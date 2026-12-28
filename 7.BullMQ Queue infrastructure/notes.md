# BullMQ — Production-Ready Redis Queue (Complete Notes)

Raw Redis (`LPUSH` / `RPOP`) sirf queue ka concept samajhne ke liye hota hai. Real-world production apps mein har baar manual push/pop likhne ke bajay hum **BullMQ** use karte hain — jo ek open-source, **battle-tested**, Redis-backed message queue library hai.

---

## 1. Architecture Diagram (Multi-Queue & Multi-Worker)

Frontend apps (React, Next.js, Expo, Flutter) tumhare backend **Producer (API Server)** ko request bhejti hain. Producer heavy kaam khud nahi karta, balki alag-alag **Queues** (`email`, `order`, `payment`) mein jobs daal kar turant response de deta hai. Peeche chal rahe **Consumers (Workers)** apni-apni queue se jobs uthate hain aur process karte hain.

```bash
  [ Frontend: React / Next.js / Expo / Flutter ]
                        │
                        ▼
              ┌───────────────────┐
              │  Producer (API)   │  <-- Fast! Sirf job queue mein daalta hai
              │   (src/api.js)    │
              └─────────┬─────────┘
                        │  Adds Jobs (Lightweight JSON / IDs)
                        ▼
        ┌───────────────────────────────────┐
        │         REDIS (BullMQ)            │
        │                                   │
        │  ┌─────────────────────────────┐  │      ┌─────────────────────┐
        │  │  email   : [job1] [job2]    │──┼─────►│ Consumer (Worker 1) │
        │  └─────────────────────────────┘  │      └─────────────────────┘
        │                                   │      ┌─────────────────────┐
        │                                   │─────►│ Consumer (Worker 2) │
        │                                   │      └─────────────────────┘
        │  ┌─────────────────────────────┐  │
        │  │  order   : [job1]           │──┼─────►┌─────────────────────┐
        │  └─────────────────────────────┘  │      │ Consumer (Worker 3) │
        │                                   │      └─────────────────────┘
        │  ┌─────────────────────────────┐  │
        │  │  payment : [job1]           │──┼─────►┌─────────────────────┐
        │  └─────────────────────────────┘  │      │ Consumer (Worker 4) │
        │                                   │      └─────────────────────┘
        └───────────────────────────────────┘
```

> **Scaling ka Magic:** Agar `email` queue mein bahut zyada traffic aa gaya, toh tum bas ek aur Email Worker chala do (`Worker 1` aur `Worker 2` dono milkar `email` queue ka load baant lenge) — `order` aur `payment` par koi asar nahi padega.

---

## 2. Core Concepts & Common Doubts (Zero se Samjho)

### A. Producer, Job, Queue, aur Worker mein kya farak hai?
* **Producer (`api.js`):** Jo kaam ko queue mein **daalta** hai (e.g., Express server).
* **Job:** Wo **actual data / task** jo queue mein daala gaya hai (e.g., `{ to: "yash@gmail.com", name: "Yash" }`).
* **Queue (`Redis`):** Beech ka storage dabba jahan jobs line se rakhe rehte hain.
* **Consumer / Worker (`worker.js`):** Alag Node.js process jo queue se job **uthata** hai aur use **complete** karta hai.

### B. Worker exactly karta kya hai? (Pop vs Process)
* **Redis ke andar kuch bhi process nahi hota.** Redis sirf data (parchi) sambhal kar rakhta hai.
* Worker **dono kaam** karta hai:
  1. **Pop (Uthana):** Redis se agla job nikal kar apne paas (Node.js mein) laata hai.
  2. **Process (Kaam karna):** Apne `async (job) => { ... }` function ke andar asli kaam (email bhejna, PDF banana) karta hai, aur khatam hone par Redis ko status (`completed` ya `failed`) bata deta hai.

### C. Queue mein Heavy Data (Video/PDF) kyun nahi rakhte?
Redis RAM mein chalta hai. Agar tum 500MB ki video directly Redis queue mein daaloge toh RAM full ho jayegi.
* **Best Practice:** Heavy file ko **S3 / Cloudinary** mein upload karo, aur queue mein sirf chhota sa **Job Data / File ID / URL** daalo. Worker us ID se file fetch karke process kar lega.

### D. Bina `await` ke Promise kyun nahi use kar lete?
* **Promise** Node.js ki RAM mein rehta hai — server crash/restart hua toh saare pending tasks **gayab**.
* **BullMQ** mein jobs Redis mein safely stored rehte hain, worker crash hone par doosra worker utha leta hai, aur **automatic retries** milte hain.

---

## 3. Project Setup

### Folder Structure
```bash
bullmq-demo/
├── package.json
└── src/
    ├── queue.js    # Redis connection & Queue creation
    ├── api.js      # Express server (Producer)
    └── worker.js   # Background Worker (Consumer)
```

### Dependencies Install Karo
```bash
npm init -y
npm install express bullmq ioredis
```

`package.json` mein `"type": "module"` add karo taaki `import/export` chale:
```json
{
  "type": "module"
}
```

---

## 4. Complete Implementation

### File 1: `src/queue.js` (Connection & Queue Setup)
Ek hi jagah Redis ka address aur Queue define kar dete hain taaki `api.js` aur `worker.js` dono ise use kar sakein.

```javascript
import { Queue } from "bullmq";

// Redis server ka address
export const connection = {
  host: "localhost",
  port: 6379,
};

// "emails" naam ki queue banayi
export const emailQueue = new Queue("emails", { connection });
```

---

### File 2: `src/api.js` (Producer — Express Server)
Ye API sirf user ki request leti hai, job ko `"emails"` queue mein daalti hai, aur turant response return kar deti hai.

```javascript
import express from "express";
import { emailQueue } from "./queue.js";

const app = express();
app.use(express.json());

// Producer Endpoint
app.post("/welcome-email", async (req, res) => {
  const job = await emailQueue.add(
    // 1. Job ka naam
    "send-welcome-email",

    // 2. Job ka data (payload)
    {
      to: req.body.to,
      name: req.body.name || "Learner",
    },

    // 3. Job Configuration (Retry Strategy)
    {
      attempts: 3, // Fail hone par total 3 baar try karega
      backoff: {
        type: "exponential",
        delay: 1000, // 1s -> 2s -> 4s wait karke retry karega
      },
    }
  );

  res.json({
    message: "Welcome email job added to the queue!",
    jobId: job.id,
  });
});

app.listen(3000, () => {
  console.log("Server is running on http://localhost:3000");
});
```

---

### File 3: `src/worker.js` (Consumer — Background Worker)
Ye ek alag terminal mein lagataar chalta rehta hai. Jaise hi `"emails"` queue mein koi job aata hai, ye turant use uthakar process karta hai.

```javascript
import { Worker } from "bullmq";
import { connection } from "./queue.js";

const worker = new Worker(
  // 1. Queue ka exact naam (queue.js se match hona chahiye)
  "emails",

  // 2. Business Logic (Har job ke liye ye function chalega)
  async (job) => {
    console.log("Processing email job....", job.id, job.name, job.data);

    // 1.5 second ka simulation (asli app mein yahan Nodemailer/Resend hoga)
    await new Promise((resolve) => setTimeout(resolve, 1500));

    console.log("Email job completed", job.id, job.name, job.data);
  },

  // 3. Redis connection
  { connection }
);

// Event Listeners (Job status track karne ke liye)
worker.on("completed", (job) => {
  console.log("Job Completed!", job.id, job.name, job.data);
});

worker.on("failed", (job, err) => {
  console.log("Job failed", job.id, job.name, job.data, err);
});
```

---

## 5. Retry & Exponential Backoff Kaise Kaam Karta Hai?

`api.js` mein humne ye config diya hai:
```javascript
{
  attempts: 3,
  backoff: {
    type: "exponential",
    delay: 1000,
  }
}
```
Agar email service down hone ki wajah se worker mein error aa jaye:
1. **1st Attempt:** Fail hua → BullMQ **1 second** wait karega.
2. **2nd Attempt:** Fail hua → BullMQ **2 seconds** wait karega.
3. **3rd Attempt:** Fail hua → Job permanently **`failed`** state mein chala jayega aur `worker.on("failed")` trigger hoga.

---

## 6. Run & Test Kaise Karein?

Make sure tumhara **Redis server** (`localhost:6379`) chalu ho. Phir **2 alag terminals** kholo:

**Terminal 1 — Worker Start Karo:**
```bash
node src/worker.js
```

**Terminal 2 — API Server Start Karo:**
```bash
node src/api.js
```

**Test Request Bhejo (Postman / Thunder Client / cURL):**
```bash
curl -X POST http://localhost:3000/welcome-email \
  -H "Content-Type: application/json" \
  -d '{"to":"yash@gmail.com","name":"Yash"}'
```

**Result:**
* API turant response de degi: `{"message": "Welcome email job added to the queue!", "jobId": "1"}`
* Terminal 1 mein Worker automatically jag jayega, 1.5 second wait karega, aur `Job Completed!` print kar dega.

---

## 7. Real-World Use Cases & Next Steps
* **Use Cases:** Background emails, PDF/report generation, video transcoding, AI/RAG document indexing, aur API rate-limiting/throttling.
* **Explore Further (BullMQ Docs):** Delayed jobs, Cron/Repeatable jobs, Rate Limiters, Priority Queues, aur **Bull Board** (UI dashboard).
````[cite: 1]
