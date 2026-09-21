import Task from '../models/task.model.js';

export const createTask = async (req, res) => {
  try {
    const { title, description, status } = req.body 


    const task = await Task.create({
      title,
      description,
      status, 
      userId: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: 'Task created successfully',
      data: task,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to create task',
      error: error.message,
    });
  }
};


export const getAllTask = async (req, res) => {
  try {


    const tasks = await Task.find(req.params.id);

    return res.status(200).json({
      success: true,
      data: tasks,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch tasks',
      error: error.message,
    });
  }
};

export const updateTask = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, status } = req.body;

    const updates = {};
    if (title !== undefined) updates.title = title;
    if (description !== undefined) updates.description = description;
    if (status !== undefined) updates.status = status;


    const task = await Task.findOneAndUpdate(
      { _id: id, userId: req.user._id },
      updates,
      { new: true}
    );

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found or not authorized',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Task updated successfully',
      data: task,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update task',
      error: error.message,
    });
  }
};


export const deleteTask = async (req, res) => {
  try {
    const { id } = req.params;

    const task = await Task.findOneAndDelete(id);

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found or not authorized',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Task deleted successfully',
      data: task,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to delete task',
      error: error.message,
    });
  }
};