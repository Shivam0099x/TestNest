import mongoose from "mongoose";
import Task from "../models/task.model.js";

const isClientError = (error) =>
  error?.name === "ValidationError" || error?.name === "CastError";

export const createTask = async (req, res) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const { title, description, status, priority } = req.body || {};

    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Title is required",
      });
    }

    if (description !== undefined && typeof description !== "string") {
      return res.status(400).json({
        success: false,
        message: "Description must be a string",
      });
    }

    if (status !== undefined && typeof status !== "string") {
      return res.status(400).json({
        success: false,
        message: "Status must be a string",
      });
    }

    if (priority !== undefined && typeof priority !== "string") {
      return res.status(400).json({
        success: false,
        message: "Priority must be a string",
      });
    }

    const task = await Task.create({
      title,
      ...(description !== undefined ? { description } : {}),
      ...(status !== undefined ? { status } : {}),
      ...(priority !== undefined ? { priority } : {}),
      ...(status === "completed" ? { completedAt: new Date() } : {}),
      userId: req.user.id,
    });

    return res.status(201).json({
      success: true,
      message: "Task created successfully",
      data: task,
    });
  } catch (error) {
    return res.status(isClientError(error) ? 400 : 500).json({
      success: false,
      message: "Failed to create task",
      error: error.message,
    });
  }
};

const ALLOWED_STATUSES = ["pending", "completed"];
const ALLOWED_PRIORITIES = ["low", "medium", "high"];
const ALLOWED_SORT_FIELDS = ["createdAt", "updatedAt", "title", "status", "priority"];

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const getAllTask = async (req, res) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const { status, priority, search, sort, page = "1", limit = "10" } = req.query || {};
    const filter = { userId: req.user.id };

    if (status !== undefined && status !== "") {
      if (typeof status !== "string" || !ALLOWED_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          message: `Invalid status filter. Allowed values: ${ALLOWED_STATUSES.join(", ")}`,
        });
      }
      filter.status = status;
    }

    if (priority !== undefined && priority !== "") {
      if (typeof priority !== "string" || !ALLOWED_PRIORITIES.includes(priority)) {
        return res.status(400).json({
          success: false,
          message: `Invalid priority filter. Allowed values: ${ALLOWED_PRIORITIES.join(", ")}`,
        });
      }
      filter.priority = priority;
    }

    if (typeof search === "string" && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), "i");
      filter.$or = [{ title: regex }, { description: regex }];
    }

    let sortOption = { createdAt: -1 };
    if (sort !== undefined && sort !== "") {
      if (typeof sort !== "string") {
        return res.status(400).json({
          success: false,
          message: "Invalid sort parameter",
        });
      }
      const [field, order = "desc"] = sort.split(":");
      if (
        !ALLOWED_SORT_FIELDS.includes(field) ||
        !["asc", "desc"].includes(order.toLowerCase())
      ) {
        return res.status(400).json({
          success: false,
          message: `Invalid sort parameter. Use <${ALLOWED_SORT_FIELDS.join("|")}>:<asc|desc>`,
        });
      }
      sortOption = { [field]: order.toLowerCase() === "asc" ? 1 : -1 };
    }

    const pageNum = Number(page);
    const limitNum = Number(limit);
    if (!Number.isInteger(pageNum) || pageNum < 1) {
      return res.status(400).json({
        success: false,
        message: "Invalid page parameter. Must be an integer >= 1",
      });
    }
    if (!Number.isInteger(limitNum) || limitNum < 1 || limitNum > 100) {
      return res.status(400).json({
        success: false,
        message: "Invalid limit parameter. Must be an integer between 1 and 100",
      });
    }

    const skip = (pageNum - 1) * limitNum;
    const [tasks, totalCount] = await Promise.all([
      Task.find(filter).sort(sortOption).skip(skip).limit(limitNum),
      Task.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(totalCount / limitNum);

    return res.status(200).json({
      success: true,
      data: tasks,
      pagination: {
        totalCount,
        totalPages,
        currentPage: pageNum,
        limit: limitNum,
        hasNextPage: pageNum < totalPages,
        hasPrevPage: pageNum > 1,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch tasks",
      error: error.message,
    });
  }
};

export const getTaskById = async (req, res) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID",
      });
    }

    const task = await Task.findOne({ _id: id, userId: req.user.id });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found or not authorized",
      });
    }

    return res.status(200).json({
      success: true,
      data: task,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch task",
      error: error.message,
    });
  }
};

export const updateTask = async (req, res) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID",
      });
    }

    const { title, description, status, priority } = req.body || {};

    const updates = {};
    if (title !== undefined) {
      if (typeof title !== "string" || !title.trim()) {
        return res.status(400).json({
          success: false,
          message: "Title must be a non-empty string",
        });
      }
      updates.title = title;
    }
    if (description !== undefined) {
      if (typeof description !== "string") {
        return res.status(400).json({
          success: false,
          message: "Description must be a string",
        });
      }
      updates.description = description;
    }
    if (status !== undefined) {
      if (typeof status !== "string") {
        return res.status(400).json({
          success: false,
          message: "Status must be a string",
        });
      }
      updates.status = status;
      if (status === "completed") {
        updates.completedAt = new Date();
      } else if (status === "pending") {
        updates.completedAt = null;
      }
    }
    if (priority !== undefined) {
      if (typeof priority !== "string") {
        return res.status(400).json({
          success: false,
          message: "Priority must be a string",
        });
      }
      updates.priority = priority;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one field to update is required",
      });
    }

    const task = await Task.findOneAndUpdate(
      { _id: id, userId: req.user.id },
      updates,
      { new: true, runValidators: true },
    );

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found or not authorized",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Task updated successfully",
      data: task,
    });
  } catch (error) {
    return res.status(isClientError(error) ? 400 : 500).json({
      success: false,
      message: "Failed to update task",
      error: error.message,
    });
  }
};

export const toggleTaskStatus = async (req, res) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID",
      });
    }

    const task = await Task.findOne({ _id: id, userId: req.user.id });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found or not authorized",
      });
    }

    task.status = task.status === "completed" ? "pending" : "completed";
    task.completedAt = task.status === "completed" ? new Date() : null;
    await task.save();

    return res.status(200).json({
      success: true,
      message: "Task status toggled successfully",
      data: task,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to toggle task status",
      error: error.message,
    });
  }
};

export const deleteTask = async (req, res) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID",
      });
    }

    const task = await Task.findOneAndDelete({ _id: id, userId: req.user.id });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found or not authorized",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Task deleted successfully",
      data: task,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to delete task",
      error: error.message,
    });
  }
};