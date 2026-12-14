import app from "./app.js";
import connectDB from "./config/db.js";
import { env } from "./config/env.js";
import User from "./modules/user/user.model.js";
import Session from "./modules/auth/session.model.js";
const startServer = async () => {
    try {
        await connectDB();
        await Promise.all([
            User.init(),
            Session.init(),
        ]);
        const server = app.listen(env.port, () => {
            console.log(
                `WorkForge server running on port ${env.port}`
            );

            console.log(
                `Server URL: http://localhost:${env.port}`
            );
        });

        server.on("error", (error) => {
            console.error("HTTP server error:", error.message);
            process.exit(1);
        });
    } catch (error) {
        console.error("Failed to start server:", error.message);
        process.exit(1);
    }
};

startServer();