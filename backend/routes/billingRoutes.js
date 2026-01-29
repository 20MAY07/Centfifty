import express from "express";
import db from "../config/db.js";

const router = express.Router();

/* =========================
   GET PRODUCT BY QR CODE
   /api/product/:code
========================= */
router.get("/product/:code", async (req, res) => {
  try {
    const { code } = req.params;

    const { rows } = await db.query(
      "SELECT product_name, price, gst_percent FROM products WHERE product_code = $1",
      [code]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: "Product not found" });
    }

    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

/* =========================
   SAVE BILL
   /api/bill
========================= */
router.post("/bill", async (req, res) => {
  try {
    const { customer, items, totals } = req.body;

    const billResult = await db.query(
      `INSERT INTO bills
       (customer_name, customer_phone, subtotal, cgst, sgst, total)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [
        customer.name,
        customer.phone,
        totals.subtotal,
        totals.gst / 2,
        totals.gst / 2,
        totals.total
      ]
    );

    const billId = billResult.rows[0].id;

    for (const item of items) {
      await db.query(
        `INSERT INTO bill_items
         (bill_id, product_name, quantity, price, gst_percent, total)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          billId,
          item.product,
          item.qty,
          item.price,
          item.gst,
          item.qty * item.price
        ]
      );
    }

    res.json({ message: "Bill saved successfully" });
  } catch (err) {
  console.error("PRODUCT API ERROR 👉", err);
  res.status(500).json({
    message: "Server error",
    error: err.message
  });
}

}
);

export default router;
