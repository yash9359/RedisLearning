# Redis mein User Profile Caching: JSON String vs. Hash

Jab humein Redis mein koi structured data (jaise User Profile object) cache karna hota hai, to iske 2 main tarike hote hain:
1. **JSON String Approach** (`SET` / `GET`) — Basic tarika
2. **Redis Hash Approach** (`HSET` / `HGETALL`) — Production-ready tarika

> **Interview Tip:** Interviews mein ye batana ki user profile ya objects ke liye stringified JSON ki jagah **Redis Hash** kyun use karna chahiye, ye dikhata hai ki aapne Redis par sach mein production-level kaam kiya hai.

---

## Project Setup

1. Apna Node.js project initialize karo aur `package.json` mein ES Modules enable karo:
```json
{
  "type": "module"
}
```

2. Zaruri packages install karo:
```bash
npm install express ioredis
```

---

## Approach 1: JSON String (`SET` & `GET`) — Basic Tarika

Is tarike mein hum poore JavaScript object ko `JSON.stringify()` se ek **string** bana dete hain aur `SET` command se Redis mein store kar dete hain. Data wapas nikalte waqt `GET` se raw string milti hai, jise `JSON.parse()` karke wapas object banana padta hai.

* **Save karne ke liye:** `SET` (har baar poori value replace hoti hai)
* **Read karne ke liye:** `GET` (raw string return karta hai)

### Isme Problem kya hai?
Maan lo user ke profile mein 10 fields hain aur aapko sirf **`age`** update karni hai. JSON String approach mein aapko:
1. Poori string Redis se fetch karni padegi (`GET`)
2. Use object mein parse karna padega (`JSON.parse`)
3. `age` field change karni padegi
4. Wapas string banana padega (`JSON.stringify`)
5. Poora object dubara Redis mein overwrite karna padega (`SET`)

Ye production mein inefficient hai!

---

## Approach 2: Redis Hash (`HSET` & `HGETALL`) — Production Tarika

**Redis Hash** data ko direct `field -> value` pairs (bilkul JavaScript object ki tarah) mein store karta hai.

* **Save karne ke liye:** `HSET` (direct object pass kar sakte ho — `JSON.stringify` ki zarurat nahi)
* **Read karne ke liye:** `HGETALL` (direct object milta hai — `JSON.parse` ki zarurat nahi)

### Production mein Hash kyun better hai?
* Aap bina poora object fetch kiye **ek single field** ko read, update, ya delete kar sakte ho.
* Numeric fields ko directly increment/decrement kar sakte ho (jaise `HINCRBY`).
* Multiple fields wale objects ke liye memory-efficient hota hai.

---

## Complete Express + `ioredis` Code

```javascript
import express from "express";
import Redis from "ioredis";

const app = express();
app.use(express.json());

// Local Redis ya environment variable se connect karna
const redis = new Redis(process.env.REDIS_URL || "redis://localhost:6379");

// JSON aur Hash ke liye alag-alag keys banane ka helper function
// (Ek hi key par String aur Hash dono rakhne se Redis WRONGTYPE error deta hai)
const makeKey = (id, type) => `user:${id}:${type}`;

// ==========================================
// 1. BASIC WAY: JSON String (SET / GET)
// ==========================================
app.post("/user/:id/json", async (req, res) => {
  const key = makeKey(req.params.id, "json");

  // Object ko string mein convert karke store kar rahe hain
  await redis.set(key, JSON.stringify(req.body));

  res.status(201).json({ savedAs: "json" });
});

app.get("/user/:id/json", async (req, res) => {
  const key = makeKey(req.params.id, "json");
  const raw = await redis.get(key);

  // String ko wapas JS object mein parse kar rahe hain
  res.json({
    user: raw ? JSON.parse(raw) : null,
  });
});

// ==========================================
// 2. PRODUCTION WAY: Redis Hash (HSET / HGETALL)
// ==========================================
app.post("/user/:id/hash", async (req, res) => {
  const key = makeKey(req.params.id, "hash");

  // Direct object store ho raha hai, stringify ki zarurat nahi
  await redis.hset(key, req.body);

  res.status(201).json({ savedAs: "hash" });
});

app.get("/user/:id/hash", async (req, res) => {
  const key = makeKey(req.params.id, "hash");

  // hgetall direct object return karta hai, parse ki zarurat nahi
  const user = await redis.hgetall(key);

  // Note: Agar key exist nahi karti, to hgetall empty object {} return karta hai
  res.json({
    user: Object.keys(user).length ? user : null,
  });
});

app.listen(3000, () => {
  console.log("Server started at http://localhost:3000");
});
```

---

## JSON String vs. Redis Hash (Quick Comparison)

| Feature | JSON String (`SET` / `GET`) | Redis Hash (`HSET` / `HGETALL`) |
| :--- | :--- | :--- |
| **Storage Format** | Single string | Native field-value map (object) |
| **Parsing chahiye?** | Haan (`stringify` aur `parse`) | Nahi (`ioredis` khud handle karta hai) |
| **1 Field Update karna** | Poora object fetch, edit aur overwrite karna padta hai | Direct single field update (`HSET`) |
| **1 Field Read karna** | Poora object fetch karke parse karna padta hai | Sirf zaruri field fetch karo (`HGET`) |
| **Nested Objects** | Aasani se store ho jaate hain | Flat objects (1 level) ke liye best hai |
| **Best Use Case** | Static data jo baar-baar update nahi hota | User profiles, sessions, frequently updated objects |

---

## Important Redis Hash Commands

| Command | Kaam kya hai? | Example (`ioredis`) |
| :--- | :--- | :--- |
| **`HSET`** | Ek ya multiple fields store/update karna | `await redis.hset("user:1:hash", { name: "Yash", age: 21 })` |
| **`HGETALL`** | Poore object ke saare fields aur values nikalna | `await redis.hgetall("user:1:hash")` |
| **`HGET`** | Sirf kisi ek specific field ki value nikalna | `await redis.hget("user:1:hash", "name")` |
| **`HDEL`** | Hash ke andar se koi field delete karna | `await redis.hdel("user:1:hash", "age")` |
| **`HEXISTS`** | Check karna ki koi field exist karti hai ya nahi (`1` ya `0`) | `await redis.hexists("user:1:hash", "email")` |
| **`HINCRBY`** | Kisi numeric field ko directly increment/decrement karna | `await redis.hincrby("user:1:hash", "loginCount", 1)` |
