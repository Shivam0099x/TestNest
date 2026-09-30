import mongoose from "mongoose";
import Task from "../models/task.model.js";

const isClientError = (error) =>
  error?.name === "ValidationError" || error?.name === "CastError";

const parseTags = (tags) => {
  if (!Array.isArray(tags) || tags.some((t) => typeof t !== "string")) {
    return null;
  }
  return [...new Set(tags.map((t) => t.trim()).filter(Boolean))];
};

export const createTask = async (req, res) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const { title, description, status, priority, dueDate, tags, categoryId } =
      req.body || {};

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

    let parsedDueDate;
    if (dueDate !== undefined && dueDate !== null) {
      parsedDueDate = new Date(dueDate);
      if (Number.isNaN(parsedDueDate.getTime())) {
        return res.status(400).json({
          success: false,
          message: "Invalid dueDate",
        });
      }
    }

    let parsedTags;
    if (tags !== undefined) {
      parsedTags = parseTags(tags);
      if (parsedTags === null) {
        return res.status(400).json({
          success: false,
          message: "Tags must be an array of strings",
        });
      }
    }

    if (
      categoryId !== undefined &&
      categoryId !== null &&
      !mongoose.Types.ObjectId.isValid(categoryId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid categoryId",
      });
    }

    const task = await Task.create({
      title,
      ...(description !== undefined ? { description } : {}),
      ...(status !== undefined ? { status } : {}),
      ...(priority !== undefined ? { priority } : {}),
      ...(status === "completed" ? { completedAt: new Date() } : {}),
      ...(dueDate !== undefined
        ? { dueDate: dueDate === null ? null : parsedDueDate }
        : {}),
      ...(parsedTags !== undefined ? { tags: parsedTags } : {}),
      ...(categoryId !== undefined ? { categoryId } : {}),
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
const ALLOWED_SORT_FIELDS = [
  "createdAt",
  "updatedAt",
  "title",
  "status",
  "priority",
  "dueDate",
];

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const getAllTask = async (req, res) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const {
      status,
      priority,
      overdue,
      archived,
      tag,
      categoryId,
      search,
      sort,
      page = "1",
      limit = "10",
    } = req.query || {};
    const filter = {
      userId: req.user.id,
      deletedAt: null,
      isArchived: archived === "true",
    };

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

    if (overdue === "true") {
      filter.dueDate = { $lt: new Date(), $ne: null };
      filter.status = "pending";
    }

    if (typeof tag === "string" && tag.trim()) {
      filter.tags = tag.trim();
    }

    if (categoryId !== undefined && categoryId !== "") {
      if (
        typeof categoryId !== "string" ||
        !mongoose.Types.ObjectId.isValid(categoryId)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid categoryId filter",
        });
      }
      filter.categoryId = categoryId;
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
      Task.find(filter)
        .sort({ isPinned: -1, ...sortOption })
        .skip(skip)
        .limit(limitNum),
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

    const task = await Task.findOne({ _id: id, userId: req.user.id, deletedAt: null });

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

    const { title, description, status, priority, dueDate, tags, categoryId } =
      req.body || {};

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
    if (dueDate !== undefined) {
      if (dueDate === null) {
        updates.dueDate = null;
      } else {
        const parsedDueDate = new Date(dueDate);
        if (Number.isNaN(parsedDueDate.getTime())) {
          return res.status(400).json({
            success: false,
            message: "Invalid dueDate",
          });
        }
        updates.dueDate = parsedDueDate;
      }
    }
    if (tags !== undefined) {
      const parsedTags = parseTags(tags);
      if (parsedTags === null) {
        return res.status(400).json({
          success: false,
          message: "Tags must be an array of strings",
        });
      }
      updates.tags = parsedTags;
    }
    if (categoryId !== undefined) {
      if (categoryId !== null && !mongoose.Types.ObjectId.isValid(categoryId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid categoryId",
        });
      }
      updates.categoryId = categoryId;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one field to update is required",
      });
    }

    const task = await Task.findOneAndUpdate(
      { _id: id, userId: req.user.id, deletedAt: null },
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

    const task = await Task.findOne({ _id: id, userId: req.user.id, deletedAt: null });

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

    const task = await Task.findOneAndUpdate(
      { _id: id, userId: req.user.id, deletedAt: null },
      { deletedAt: new Date() },
      { new: true },
    );

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found or not authorized",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Task moved to trash successfully",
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

export const getTrashTasks = async (req, res) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const tasks = await Task.find({
      userId: req.user.id,
      deletedAt: { $ne: null },
    }).sort({ deletedAt: -1 });

    return res.status(200).json({
      success: true,
      data: tasks,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch trashed tasks",
      error: error.message,
    });
  }
};

export const restoreTask = async (req, res) => {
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

    const task = await Task.findOneAndUpdate(
      { _id: id, userId: req.user.id, deletedAt: { $ne: null } },
      { deletedAt: null },
      { new: true },
    );

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Trashed task not found or not authorized",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Task restored successfully",
      data: task,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to restore task",
      error: error.message,
    });
  }
};

export const toggleArchiveTask = async (req, res) => {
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

    const task = await Task.findOne({
      _id: id,
      userId: req.user.id,
      deletedAt: null,
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found or not authorized",
      });
    }

    task.isArchived = !task.isArchived;
    await task.save();

    return res.status(200).json({
      success: true,
      message: task.isArchived ? "Task archived" : "Task unarchived",
      data: task,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to toggle archive status",
      error: error.message,
    });
  }
};

export const togglePinTask = async (req, res) => {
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

    const task = await Task.findOne({
      _id: id,
      userId: req.user.id,
      deletedAt: null,
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found or not authorized",
      });
    }

    task.isPinned = !task.isPinned;
    await task.save();

    return res.status(200).json({
      success: true,
      message: task.isPinned ? "Task pinned" : "Task unpinned",
      data: task,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to toggle pin status",
      error: error.message,
    });
  }
};

export const addSubtask = async (req, res) => {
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

    const { title } = req.body || {};
    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Subtask title is required",
      });
    }

    const task = await Task.findOneAndUpdate(
      { _id: id, userId: req.user.id, deletedAt: null },
      { $push: { subtasks: { title: title.trim(), completed: false } } },
      { new: true, runValidators: true },
    );

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found or not authorized",
      });
    }

    return res.status(201).json({
      success: true,
      message: "Subtask added successfully",
      data: task,
    });
  } catch (error) {
    return res.status(isClientError(error) ? 400 : 500).json({
      success: false,
      message: "Failed to add subtask",
      error: error.message,
    });
  }
};

export const toggleSubtask = async (req, res) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const { id, subId } = req.params;
    if (
      !mongoose.Types.ObjectId.isValid(id) ||
      !mongoose.Types.ObjectId.isValid(subId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid task or subtask ID",
      });
    }

    const task = await Task.findOne({
      _id: id,
      userId: req.user.id,
      deletedAt: null,
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found or not authorized",
      });
    }

    const subtask = task.subtasks.id(subId);
    if (!subtask) {
      return res.status(404).json({
        success: false,
        message: "Subtask not found",
      });
    }

    subtask.completed = !subtask.completed;
    await task.save();

    return res.status(200).json({
      success: true,
      message: "Subtask toggled successfully",
      data: task,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to toggle subtask",
      error: error.message,
    });
  }
};

export const bulkUpdateStatus = async (req, res) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const { ids, status } = req.body || {};
    if (
      !Array.isArray(ids) ||
      ids.length === 0 ||
      ids.some((id) => !mongoose.Types.ObjectId.isValid(id))
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid task ids array is required",
      });
    }

    if (typeof status !== "string" || !ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Allowed values: ${ALLOWED_STATUSES.join(", ")}`,
      });
    }

    const result = await Task.updateMany(
      { _id: { $in: ids }, userId: req.user.id, deletedAt: null },
      {
        status,
        completedAt: status === "completed" ? new Date() : null,
      },
    );

    return res.status(200).json({
      success: true,
      message: "Tasks updated successfully",
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to bulk update tasks",
      error: error.message,
    });
  }
};

export const bulkDeleteTasks = async (req, res) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const { ids } = req.body || {};
    if (
      !Array.isArray(ids) ||
      ids.length === 0 ||
      ids.some((id) => !mongoose.Types.ObjectId.isValid(id))
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid task ids array is required",
      });
    }

    const result = await Task.updateMany(
      { _id: { $in: ids }, userId: req.user.id, deletedAt: null },
      { deletedAt: new Date() },
    );

    return res.status(200).json({
      success: true,
      message: "Tasks moved to trash successfully",
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to bulk delete tasks",
      error: error.message,
    });
  }
};

export const getTaskStats = async (req, res) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfDay = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
    );

    const userObjectId = new mongoose.Types.ObjectId(req.user.id);

    const [stats] = await Task.aggregate([
      { $match: { userId: userObjectId } },
      {
        $group: {
          _id: null,
          totalActive: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ["$deletedAt", null] }, { $eq: ["$isArchived", false] }] },
                1,
                0,
              ],
            },
          },
          pending: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$deletedAt", null] },
                    { $eq: ["$isArchived", false] },
                    { $eq: ["$status", "pending"] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          completed: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$deletedAt", null] },
                    { $eq: ["$isArchived", false] },
                    { $eq: ["$status", "completed"] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          overdue: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$deletedAt", null] },
                    { $eq: ["$isArchived", false] },
                    { $eq: ["$status", "pending"] },
                    { $ne: ["$dueDate", null] },
                    { $lt: ["$dueDate", now] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          dueToday: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$deletedAt", null] },
                    { $eq: ["$isArchived", false] },
                    { $gte: ["$dueDate", startOfDay] },
                    { $lt: ["$dueDate", endOfDay] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          archived: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ["$deletedAt", null] }, { $eq: ["$isArchived", true] }] },
                1,
                0,
              ],
            },
          },
          trashed: {
            $sum: { $cond: [{ $ne: ["$deletedAt", null] }, 1, 0] },
          },
        },
      },
      { $project: { _id: 0 } },
    ]);

    return res.status(200).json({
      success: true,
      data: stats || {
        totalActive: 0,
        pending: 0,
        completed: 0,
        overdue: 0,
        dueToday: 0,
        archived: 0,
        trashed: 0,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch task stats",
      error: error.message,
    });
  }
};