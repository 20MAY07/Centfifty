import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import billingRoutes from "./routes/billingRoutes.js";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// 🔑 SINGLE ROUTE FILE
app.use("/api", billingRoutes);

const PORT = 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
