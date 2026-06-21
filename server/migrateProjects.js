import mongoose from "mongoose";
import dotenv from "dotenv";
import Project from "./Model/project.js";

dotenv.config();

mongoose.connect(process.env.DATABASE_URL).then(async () => {
  console.log("Connected to MongoDB for migration");
  try {
    const projects = await Project.find({});
    let updatedCount = 0;
    
    for (let project of projects) {
      if (project.milestones && project.milestones.length > 0) {
        // Find all unique departments associated with these milestones
        const depIds = new Set();
        for (let m of project.milestones) {
          if (m.departmentId) depIds.add(m.departmentId.toString());
        }
        
        // Add a legacy deliverable
        project.deliverables.push({
          title: "Legacy Deliverable",
          description: "Auto-migrated from old milestone structure",
          departments: Array.from(depIds),
          milestones: project.milestones,
          status: "Pending"
        });
        
        // Clear old milestones to prevent duplication? 
        // Actually, let's keep them in the old array just in case, but maybe empty them out to save space and enforce the new structure.
        project.milestones = [];
        
        await project.save();
        updatedCount++;
      }
    }
    
    console.log(`Successfully migrated ${updatedCount} projects.`);
  } catch (error) {
    console.error("Migration Error:", error);
  } finally {
    mongoose.disconnect();
  }
}).catch(err => {
  console.error("DB Connection Error:", err);
});
