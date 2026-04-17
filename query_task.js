import mongoose from "mongoose";
import Task from "./server/Model/task.js";
mongoose.connect("mongodb://127.0.0.1:27017/productivetimer");
Task.findById("69d8b1b3a96df134ee0ae023").then(t => { console.log(JSON.stringify(t, null, 2)); process.exit(0); });
