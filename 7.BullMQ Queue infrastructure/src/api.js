import express, { json } from "express";
import { emailQueue } from "./queue.js";

// ye producer hai


const app = express();

app.use(express.json());


app.post("/welcome-email", async (req, res) => {

    const job = await emailQueue.add(
        "send-welcome-email",
        {
            to: req.body.to,
            name: req.body.name || "Learner",

        }, {
        // configuration 
        attempts: 3,
        backoff: {
            type: "exponential",
            delay: 1000,
        }

    }
    );

    res.json({
        message: "welcome email job added to the queue !", jobId: job.id
    })

});



app.listen(3000, () => {
    console.log(`Server is running on http://localhost:3000`);
})