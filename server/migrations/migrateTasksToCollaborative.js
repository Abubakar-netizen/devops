import mongoose from 'mongoose';
import Task from '../Model/task.js';

/**
 * Migration script to convert existing single-employee tasks to collaborative format
 * Run this once after deploying the collaborative task feature
 */
export async function migrateTasksToCollaborative() {
    try {
        console.log('Starting task migration to collaborative format...');

        // Find all tasks that have 'employee' field but no 'employees' array
        const tasks = await Task.find({
            employee: { $exists: true },
            $or: [
                { employees: { $exists: false } },
                { employees: { $size: 0 } }
            ]
        });

        console.log(`Found ${tasks.length} tasks to migrate`);

        let migrated = 0;
        for (const task of tasks) {
            // Set employees array from single employee
            if (!task.employees || task.employees.length === 0) {
                task.employees = [task.employee];
            }

            // Initialize contributions if not present
            if (!task.contributions || task.contributions.length === 0) {
                task.contributions = [{
                    employee: task.employee,
                    progressUpdates: [],
                    timeContributed: task.totalWorkedSeconds || 0,
                    lastActive: task.updatedAt || new Date()
                }];
            }

            await task.save();
            migrated++;

            if (migrated % 100 === 0) {
                console.log(`Migrated ${migrated}/${tasks.length} tasks...`);
            }
        }

        console.log(`✓ Successfully migrated ${migrated} tasks to collaborative format`);
        return { success: true, migrated };

    } catch (error) {
        console.error('Error during task migration:', error);
        return { success: false, error: error.message };
    }
}

// Run migration if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
    const MONGODB_URI = process.env.DATABASE_URL || process.env.MONGODB_URI || 'mongodb://localhost:27017/productive-timer';

    mongoose.connect(MONGODB_URI)
        .then(async () => {
            console.log('Connected to MongoDB');
            const result = await migrateTasksToCollaborative();
            console.log('Migration result:', result);
            await mongoose.disconnect();
            process.exit(result.success ? 0 : 1);
        })
        .catch(err => {
            console.error('MongoDB connection error:', err);
            process.exit(1);
        });
}
