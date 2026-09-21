import User from "../models/user.model.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(400).json({
        message: "Invalid email or password",
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      return res.status(400).json({
        message: "Invalid email or password",
      });
    }

    const token = jwt.sign(
      { id: user._id, userName: user.userName },
      process.env.JWT_SECRET,
      { expiresIn: "1d" },
    );

    res.cookie("token", token);
    res.status(200).json({
      success: true,
      message: "User loggedIn successfully.",
      user: {
        id: user._id,
        userName: user.userName,
        email: user.email,
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: "Internal server error in login controller ",
      success: false,
    });
  }
};

export const logout = async (req, res) => {
  try {
    const token = req.cookies.token;

    res.clearCookie("token");

    return res.status(200).json({
      message: "User logged out successfully",
    });
  } catch (error) {
    return res.status(500).json({
      message: "Internal Server Error in logout controller",
    });
  }
};

export const register = async (req, res) => {
  try {
    const { userName, email, password } = req.body;

    if (!userName || !email || !password) {
      return res.status(500).json({
        message: "All fields are requireddd",
      });
    }

    const existingUserNameOrEmail = await User.findOne({
      $or: [{ email }, { userName }],
    });

    if (existingUserNameOrEmail) {
      return res.status(500).json({
        message: "Email or userName already exist ",
      });
    }

    const hash = await bcrypt.hash(password, 10);

    const newUser = await User.create({
      userName,
      email,
      password: hash,
    });

    const token = jwt.sign(
      {
        id: newUser._id,
        userName: newUser.userName,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "1d",
      },
    );

    res.cookie("token", token, {
      httpOnly: true,
      sameSite: "strict",
    });

    return res.status(201).json({
      message: "User Registered Successfully",
      user: {
        id: newUser._id,
        userName: newUser.userName,
        email: newUser.email,
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: "Internal Server Error in Register controller" + error,
    });
  }
};

export const getme = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.json({
        message: "User Not found ",
      });
    }
    return res.status(200).json({
      message: "Profile Fetched Successfully",
      user:{
        id : user._id,
        userName:user.userName,
        email:user.email
      }
    });
  } catch (error) {
    return res.status(500).json({
      message: "Error in get profile controller ",
    });
  }
};
