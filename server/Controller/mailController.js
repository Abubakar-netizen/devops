import cron from "node-cron";
import puppeteer from "puppeteer";
import nodemailer from "nodemailer";
import Employee from "../Model/employee.js";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import jwt from "jsonwebtoken";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Helper to get date range for previous month
const getPreviousMonthRange = () => {
  const now = new Date();
  const firstDayPrevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastDayPrevMonth = new Date(now.getFullYear(), now.getMonth(), 0);
  
  return {
    start: firstDayPrevMonth.toISOString().split("T")[0],
    end: lastDayPrevMonth.toISOString().split("T")[0],
    monthName: firstDayPrevMonth.toLocaleString("default", { month: "long" }),
    year: firstDayPrevMonth.getFullYear()
  };
};

export const sendMonthlyReports = async () => {
  const { start, end, monthName, year } = getPreviousMonthRange();
  console.log(`[Cron] Starting Monthly Report Generation for ${monthName} ${year}...`);

  const employees = await Employee.find({ email: { $exists: true, $ne: "" } });
  if (employees.length === 0) {
    console.log("[Cron] No employees with email found. Skipping.");
    return;
  }

  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  });

  const transporter = nodemailer.createTransport({
    pool: true,
    maxConnections: 1,
    maxMessages: 50,
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT || 587,
    secure: process.env.SMTP_SECURE === "true", // true for 465, false for other ports
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  for (const employee of employees) {
    let page = null;
    try {
      console.log(`[Cron] Generating PDF for ${employee.fullName} (${employee.email})...`);
      page = await browser.newPage();
      
      // Use localhost to access the own server's frontend
      const port = process.env.PORT || 5000;
      
      // Generate a temporary system token to allow the frontend to fetch data
      const token = jwt.sign(
        { id: employee._id, email: employee.email, role: "employee" },
        process.env.JWT_SECRET || "fallback_secret",
        { expiresIn: "10m" }
      );
      
      const url = `http://localhost:${port}/#/print-report/${employee._id}?start=${start}&end=${end}&token=${token}`;
      
      await page.goto(url, { waitUntil: "networkidle0" });
      
      // Wait for the report mount point to appear
      await page.waitForSelector("#print-mount", { timeout: 30000 });
      
      // Give charts time to render
      await new Promise(r => setTimeout(r, 3000));
      
      // Set viewport to a good size for landscape capture
      await page.setViewport({ width: 1200, height: 1600 });

      const pdfBuffer = await page.pdf({
        format: "A4",
        landscape: true,
        printBackground: true,
        margin: { top: "0mm", right: "0mm", bottom: "0mm", left: "0mm" }
      });

      console.log(`[Cron] Dispatching email to ${employee.email}...`);
      await transporter.sendMail({
        from: `"${process.env.SMTP_FROM_NAME || 'Productive Timer'}" <${process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER}>`,
        to: employee.email,
        subject: `Monthly Attendance & Performance Report - ${monthName} ${year}`,
        text: `Hello ${employee.fullName},\n\nPlease find attached your performance and attendance report for the month of ${monthName} ${year}.\n\nBest regards,\nManagement`,
        attachments: [
          {
            filename: `Report_${employee.fullName.replace(/\s+/g, '_')}_${monthName}_${year}.pdf`,
            content: pdfBuffer
          }
        ]
      });

      console.log(`[Cron] Successfully sent report to ${employee.fullName} (${employee.email})`)
      
      // Optional: Add a slight delay to avoid triggering any rate limits
      await new Promise(r => setTimeout(r, 2000));
    } catch (err) {
      console.error(`[Cron] Error processing report for ${employee.fullName}:`, err.message);
    } finally {
      if (page && !page.isClosed()) {
        try {
          await page.close();
        } catch (e) {
          console.error(`[Cron] Could not close page for ${employee.fullName}:`, e.message);
        }
      }
    }
  }

  await browser.close();
  console.log("[Cron] Monthly Report Task completed.");
};

export const sendSingleReport = async (employeeId) => {
  const { start, end, monthName, year } = getPreviousMonthRange();
  const employee = await Employee.findById(employeeId);
  if (!employee) throw new Error("Employee not found");

  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"]
  });

  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: process.env.SMTP_PORT || 587,
      secure: process.env.SMTP_SECURE === "true",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    const page = await browser.newPage();
    
    // Add debugging listeners
    page.on('console', msg => console.log('[Puppeteer Console]:', msg.text()));
    page.on('pageerror', err => console.log('[Puppeteer Page Error]:', err.toString()));
    page.on('requestfailed', request => console.log(`[Puppeteer Request Failed]: ${request.url()} - ${request.failure()?.errorText}`));

    const port = process.env.PORT || 5000;
    
    // Generate a temporary system token to allow the frontend to fetch data
    const token = jwt.sign(
      { id: employee._id, email: employee.email, role: "employee" },
      process.env.JWT_SECRET || "fallback_secret",
      { expiresIn: "10m" }
    );
    
    const url = `http://localhost:${port}/#/print-report/${employee._id}?start=${start}&end=${end}&token=${token}`;
    
    console.log(`[Test] Visiting ${url}`);
    
    try {
      await page.goto(url, { waitUntil: "networkidle0", timeout: 45000 });
      console.log("[Test] Page loaded successfully.");
    } catch (e) {
      console.log(`[Test] Page load timed out or failed: ${e.message}`);
      await page.screenshot({ path: '/home/mernhosting/Desktop/Productive Timer/ProductiveTimer/server/puppeteer_debug.png' });
    }

    await page.waitForSelector("#print-mount", { timeout: 30000 });
    
    // Give charts time to render
    console.log("[Test] Waiting for chart animations...");
    await new Promise(r => setTimeout(r, 3000));
    
    await page.setViewport({ width: 1200, height: 1600 });

    const pdfBuffer = await page.pdf({
      format: "A4",
      landscape: true,
      printBackground: true
    });

    await page.close();

    await transporter.sendMail({
      from: `"${process.env.SMTP_FROM_NAME || 'Productive Timer'}" <${process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER}>`,
      to: "haris.jav14@gmail.com",
      subject: `TEST: Monthly Report - ${monthName} ${year}`,
      text: `Test report for ${employee.fullName}`,
      attachments: [{ filename: "report.pdf", content: pdfBuffer }]
    });

    return { success: true, message: `Report sent to haris.jav14@gmail.com for ${employee.fullName}` };
  } finally {
    await browser.close();
  }
};

// Initialize Cron Job (1st of every month at 00:00)
export const initReportingCron = () => {
  cron.schedule("0 0 1 * *", () => {
    sendMonthlyReports();
  });
  console.log("✅ Monthly Reporting Cron Initialized (Runs 1st of month)");
};
