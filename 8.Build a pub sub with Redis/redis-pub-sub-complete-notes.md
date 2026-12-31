# Redis Pub/Sub (Publish / Subscribe) — Complete Notes

> **Source Context:** Chai aur Code (Redis Series) + Practical Node.js (`ioredis` & Express) Implementation.

---

## 1. Notification ka Asli Matlab Kya Hai?

Backend development me **Notification** ka matlab sirf phone par aane wali ring ya pop-up nahi hota. Notification ka matlab hai **user ya kisi dusre system tak koi message/update pahunchana** — chahe uska medium kuch bhi ho:

* Email bhejna
* WhatsApp / SMS bhejna
* App me Badge Count update karna (jaise unread messages `1`, `2`)
* Database me koi log ya status update karna

In sab ko real-time me bina services ko aapas me tight-couple kiye handle karne ke liye **Pub/Sub** pattern use hota hai.

---

## 2. Redis Pub/Sub Kya Hota Hai?

Redis me **Pub/Sub (Publish / Subscribe)** built-in milta hai aur ye backend interviews ka kaafi popular topic hai.

Isko ek **YouTube Channel** ki tarah samjho:

* **Publisher:** YouTuber (jo naya video upload karta hai).
* **Channel:** YouTube Channel ka naam (jaise `order` ya `notification`).
* **Subscriber:** Viewer (jisne channel subscribe kiya hua hai).

Pub/Sub me **Publisher** ko nahi pata hota ki kitne log sun rahe hain, aur **Subscriber** ko nahi pata hota ki message kisne bheja hai. Dono sirf ek common **Channel** ke through baat karte hain.

### Architecture Diagram (Exact Flow)

```mermaid
flowchart LR
    P["Publisher<br/>(App / Service)"]

    subgraph Redis["Redis"]
        CH["Channel<br/>(order / notification)"]
    end

    subgraph Active["Active Subscribers"]
        SA["Subscriber A"]
        SB["Subscriber B"]
    end

    subgraph Inactive["InActive Subscribers"]
        SC["Subscriber C"]
    end

    P -->|"channel message"| CH
    CH -->|"Deliver"| SA
    CH -->|"Deliver"| SB
    CH -.->|"not connected"| SC

    style Active stroke:#22c55e,stroke-width:2px,color:#22c55e
    style Inactive stroke:#ef4444,stroke-width:2px,stroke-dasharray: 5 5,color:#ef4444
    style SC stroke:#ef4444,stroke-width:2px,stroke-dasharray: 5 5
    style Redis stroke:#94a3b8,stroke-width:2px
```

### Diagram se Samajhne Wali Important Baatein:

1. **Active Subscribers (`Subscriber A` & `Subscriber B`):** Ye dono Redis ke `channel` se actively connected hain. Jaise hi Publisher message bhejega, Redis turant dono ko **Deliver** kar dega.
2. **Inactive Subscriber (`Subscriber C`):** Ye abhi connected nahi hai (`not connected`). Isko ye message **nahi milega**.
3. **Fire and Forget Nature:** Redis Pub/Sub messages ko store (save) karke nahi rakhta. Agar `Subscriber C` baad me online aata hai, toh purana message usko nahi milega. (Agar message save rakhna ho toh *Redis Streams* ya *Kafka/RabbitMQ* use karte hain).

---

## 3. Complete Code Walkthrough

Is setup me humare paas 2 alag files hoti hain:

1. **`subscriber.js`** — Jo Redis channel par baithega aur messages sunega.
2. **`server.js` (Publisher)** — Ek Express API jo request aane par Redis channel par message publish karegi.

### Step 1: Subscriber Code (`src/subscriber.js`)

```javascript
import Redis from "ioredis";

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";

// 1. Dedicated Redis connection for subscribing
const subscriber = new Redis(REDIS_URL);

// 2. 'notification' channel ko subscribe karna
subscriber.subscribe("notification", (err) => {
    if (err) {
        console.error("Failed to subscribe: %s", err.message);
        return;
    }
    console.log("Subscribed successfully!");
});

// 3. Jab bhi kisi subscribed channel par message aayega, ye event chalega
subscriber.on("message", (channel, message) => {
    console.log("Received on", channel, ":", JSON.parse(message));
});
```

#### Key Points:

* `ioredis` library Node.js ko Redis server se connect karti hai.
* Redis me data **string** format me travel karta hai, isliye incoming `message` ko wapas JavaScript object banane ke liye `JSON.parse(message)` use karte hain.

---

### Step 2: Express API & Publisher Code (`src/server.js`)

```javascript
import express from "express";
import Redis from "ioredis";

const app = express();
app.use(express.json());

// Publisher ke liye alag Redis connection
const publisher = new Redis(process.env.REDIS_URL || "redis://localhost:6379");

app.post("/notify", async (req, res) => {
    const payload = {
        title: req.body.title || "Default Title",
        createdAt: new Date().toISOString(),
    };

    // Object ko string bana kar 'notification' channel par publish karna
    // publisher.publish() return karta hai ki kitne active subscribers ko message mila
    const receivers = await publisher.publish("notification", JSON.stringify(payload));

    res.json({
        message: "Notification sent successfully",
        activeSubscribersReached: receivers,
    });
});

app.listen(3000, () => {
    console.log("Server is running on http://localhost:3000");
});
```

#### Key Points:

* `JSON.stringify(payload)` — Kyunki Redis Pub/Sub directly JS objects nahi bhej sakta, pehle string me convert karna padta hai.
* `const receivers = await publisher.publish(...)` — Ye number return karta hai (e.g., `2`) jo batata hai ki us waqt kitne **Active Subscribers** ne wo message receive kiya.

---

## 4. Deep Dive: Common Doubts & Important Concepts

### Q1. Message toh `'notification'` channel par aayega, phir `.on('message', ...)` kyu likhte hain?

Yahaan **Channel Name** aur **Event Name** alag-alag cheezein hain:

* **`'notification'`** = Channel ka naam (jahaan Publisher data daal raha hai).
* **`'message'`** = `ioredis` ka **built-in event**, jo tab trigger hota hai jab *kisi bhi* subscribed channel par naya data aaye.

Ek hi subscriber multiple channels bhi sun sakta hai, isliye `ioredis` callback me dono cheezein deta hai — `(channel, message)`:

```javascript
subscriber.subscribe("notification", "orders");

subscriber.on("message", (channel, message) => {
    const data = JSON.parse(message);

    if (channel === "notification") {
        console.log("Notification aaya:", data);
    } else if (channel === "orders") {
        console.log("Order update aaya:", data);
    }
});
```

---

### Q2. Multiple Subscribers Kaise Banate Hain?

Har subscriber ka apna **alag `new Redis()` connection** hota hai. Real-world microservices me har service (jaise `email-service.js`, `sms-service.js`, `analytics-service.js`) apna khud ka subscriber banati hai.

Jab Publisher ek message bhejega, Redis uski copy saare active subscribers ko ek saath bhej dega (**Fan-out / Broadcast**).

#### Clean Helper Function (Multiple Subscribers ke liye):

Har subscriber par `.on("message", ...)` lagana zaroori hota hai, warna message silently ignore ho jayega. Boilerplate kam karne ke liye helper bana sakte ho:

```javascript
import Redis from "ioredis";

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";

function createSubscriber(channel, handler) {
    const sub = new Redis(REDIS_URL);

    sub.subscribe(channel, (err) => {
        if (err) console.error(`Failed to subscribe to ${channel}:`, err.message);
    });

    sub.on("message", (ch, msg) => {
        handler(JSON.parse(msg), ch);
    });

    return sub;
}

// Subscriber A
createSubscriber("notification", (data) => {
    console.log("[Email Service]:", data);
});

// Subscriber B
createSubscriber("notification", (data) => {
    console.log("[Push Service]:", data);
});
```

> **Pro-Tip:** Agar tumhare paas **ek hi server** hai aur ek message par 2 kaam karne hain (e.g., DB save + Email), toh 2 alag Redis connections mat banao. Ek hi subscriber ke `on("message")` me dono functions call kar do.

---

### Q3. Publisher aur Subscriber ke liye alag `new Redis()` connection kyu banate hain?

Redis ka rule hai: jab koi connection `.subscribe()` mode me chala jata hai, toh wo **sirf messages sunne ke liye lock ho jata hai**. Tum us same `subscriber` connection se normal Redis commands (`GET`, `SET`, `PUBLISH`) nahi chala sakte. Isliye hamesha alag connections rakhe jaate hain.

---

## 5. Common Mistakes to Avoid

| Mistake | Problem | Fix |
| :--- | :--- | :--- |
| URL me `localhots` likhna | Connection fail ho jayega | Hamesha `localhost` check karein |
| `.on("message")` bhool jana | Message aayega par code handle nahi karega | Har subscriber par `.on("message")` lagayein |
| `JSON.stringify` / `JSON.parse` bhoolna | `[object Object]` print hoga ya parse error aayega | Publish par `stringify`, receive par `parse` karein |
| Same connection se `publish` aur `subscribe` | Redis error throw karega | Dono ke liye alag `new Redis()` instances banayein |

---

## 6. Interview Quick-Revision Cheat Sheet

* **Pattern:** Decoupled real-time messaging (Publisher ko Subscriber ke baare me kuch nahi pata).
* **Delivery Guarantee:** *At-most-once* (Fire & Forget). Offline subscribers ko message nahi milta.
* **Return Value of `publish()`:** Active subscribers ka count jinhe message deliver hua.
* **Best Use Cases:** Live chat apps, real-time notifications, live score updates, microservices event broadcasting.