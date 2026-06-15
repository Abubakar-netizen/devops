import ChatRoom from "../Model/chatRoom.js";
import ChatMessage from "../Model/chatMessage.js";
import Employee from "../Model/employee.js";
import Department from "../Model/department.js";

// Ensure department channels exist and user is in them
const ensureDepartmentChannels = async (userId) => {
  try {
    const user = await Employee.findById(userId);
    // Employee model uses 'department' not 'departmentId'
    if (!user || !user.department) return;

    let deptChannel = await ChatRoom.findOne({
      type: "department",
      departmentId: user.department,
    });

    if (!deptChannel) {
      const dept = await Department.findById(user.department);
      if (dept) {
        deptChannel = new ChatRoom({
          name: `${dept.name} Department`,
          type: "department",
          departmentId: user.department,
          members: [userId],
          description: `General chat for the ${dept.name} department.`,
        });
        await deptChannel.save();
        console.log(`[Chat] Created department channel for: ${dept.name}`);
      }
    } else {
      // Use .toString() for ObjectId comparison
      if (!deptChannel.members.map(m => m.toString()).includes(userId.toString())) {
        deptChannel.members.push(userId);
        await deptChannel.save();
        console.log(`[Chat] Added user ${userId} to department channel: ${deptChannel.name}`);
      }
    }
  } catch (error) {
    console.error("Error ensuring department channel:", error);
  }
};

export const getUserRooms = async (req, res) => {
  try {
    const { userId } = req.params;
    await ensureDepartmentChannels(userId);

    const rooms = await ChatRoom.find({ members: userId })
      .populate("members", "fullName username profilePicture email role")
      .populate("departmentId", "name")
      .sort({ updatedAt: -1 });

    res.status(200).json(rooms);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch rooms", error: error.message });
  }
};

export const getRoomMessages = async (req, res) => {
  try {
    const { roomId } = req.params;
    const messages = await ChatMessage.find({ room: roomId })
      .populate("sender", "fullName profilePicture")
      .sort({ createdAt: 1 }); // Oldest to newest
    res.status(200).json(messages);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch messages", error: error.message });
  }
};

export const createDirectMessage = async (req, res) => {
  try {
    const { user1Id, user2Id } = req.body;

    // Check if DM already exists
    const existingRoom = await ChatRoom.findOne({
      type: "direct",
      members: { $all: [user1Id, user2Id] },
    }).populate("members", "fullName profilePicture username email role");

    if (existingRoom) {
      return res.status(200).json(existingRoom);
    }

    const newRoom = new ChatRoom({
      type: "direct",
      members: [user1Id, user2Id],
    });

    await newRoom.save();
    const populatedRoom = await ChatRoom.findById(newRoom._id).populate(
      "members",
      "fullName profilePicture username email role"
    );

    res.status(201).json(populatedRoom);
  } catch (error) {
    res.status(500).json({ message: "Failed to create direct message", error: error.message });
  }
};

export const createGroup = async (req, res) => {
  try {
    const { name, members, createdBy, description } = req.body;

    // Ensure creator is in members
    const memberSet = new Set(members);
    memberSet.add(createdBy);

    const newRoom = new ChatRoom({
      name,
      type: "group",
      members: Array.from(memberSet),
      createdBy,
      description,
    });

    await newRoom.save();
    const populatedRoom = await ChatRoom.findById(newRoom._id).populate(
      "members",
      "fullName profilePicture username email role"
    );

    res.status(201).json(populatedRoom);
  } catch (error) {
    res.status(500).json({ message: "Failed to create group", error: error.message });
  }
};

export const sendMessage = async (req, res) => {
  try {
    const { roomId, senderId, content } = req.body;

    const message = new ChatMessage({
      room: roomId,
      sender: senderId,
      content,
      readBy: [senderId],
    });

    await message.save();

    // Update room updatedAt to bubble it up in the list
    await ChatRoom.findByIdAndUpdate(roomId, { updatedAt: new Date() });

    const populatedMessage = await ChatMessage.findById(message._id).populate(
      "sender",
      "fullName profilePicture"
    );

    // If using socket in route directly we could emit here, but we will likely emit from frontend or socket event handler
    // req.app.get("io").to(roomId).emit("chat_receive_message", populatedMessage);

    res.status(201).json(populatedMessage);
  } catch (error) {
    res.status(500).json({ message: "Failed to send message", error: error.message });
  }
};

export const markMessagesAsRead = async (req, res) => {
  try {
    const { roomId, userId } = req.body;
    await ChatMessage.updateMany(
      { room: roomId, readBy: { $ne: userId } },
      { $push: { readBy: userId } }
    );
    res.status(200).json({ message: "Messages marked as read" });
  } catch (error) {
    res.status(500).json({ message: "Failed to mark as read", error: error.message });
  }
};
