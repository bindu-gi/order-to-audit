
// const express = require("express");
// const cors = require("cors");
// require("./db");

// const app = express();

// app.use(cors());
// app.use(express.json());

// const PORT = 5000;

// app.get("/", (req, res) => {
//     res.send("Order-to-Audit Backend is running!");
// });

// app.get("/api/health", (req, res) => {
//     res.json({
//         status: "success",
//         message: "Backend is working properly"
//     });
// });

// app.listen(PORT, () => {
//     console.log(`Server running on http://localhost:${PORT}`);
// });



const express = require("express");
const cors = require("cors");
const purchasesRouter = require("./routes/purchases");
const ordersRouter = require("./routes/orders");
require("./db");
const productionRouter = require("./routes/production");
const reportsRouter = require("./routes/reports");
const authRouter = require("./routes/auth");
const dispatchesRoutes = require("./routes/dispatches");
const paymentsRoutes = require("./routes/payments");
const mastersRoutes = require("./routes/masters");
const app = express();

app.use(cors());
app.use(express.json());
app.use("/api/auth", authRouter);
app.use("/api/purchases", purchasesRouter);
app.use("/api/reports", reportsRouter);
app.use("/api/orders", ordersRouter);
app.use("/api/dispatches", dispatchesRoutes);
app.use("/api/payments", paymentsRoutes);
app.use("/api/production", productionRouter);
app.use("/api/masters", mastersRoutes);
const PORT = 5000;

app.get("/", (req, res) => {
    res.send("Order-to-Audit Backend is running!");
});

app.get("/api/health", (req, res) => {
    res.json({
        status: "success",
        message: "Backend is working properly"
    });
});



app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});