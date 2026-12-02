const bcrypt = require("bcrypt");
const pool = require("./db");
const readline = require("readline");

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

const demoEmails = [
    "admin@orderaudit.com",
    "salesa@orderaudit.com",
    "salesb@orderaudit.com",
    "production@orderaudit.com",
    "auditor@orderaudit.com",
    "owner@orderaudit.com"
];

rl.question("Enter a demo password for all 6 accounts: ", async (password) => {
    try {
        if (!password || password.length < 8) {
            console.log("Password must contain at least 8 characters.");
            return;
        }

        const passwordHash = await bcrypt.hash(password, 10);

        const result = await pool.query(
            `UPDATE users
             SET password_hash = $1
             WHERE email = ANY($2::varchar[])`,
            [passwordHash, demoEmails]
        );

        console.log(`Successfully updated ${result.rowCount} accounts.`);

    } catch (error) {
        console.error("Password initialization failed:", error.message);
    } finally {
        rl.close();
        await pool.end();
    }
});