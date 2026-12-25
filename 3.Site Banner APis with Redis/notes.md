# Redis Learning — Day 1

## 1. What is Redis?

Redis (Remote Dictionary Server) ek in-memory data store hai,
jo primarily RAM mein data store karta hai.

Redis ko basic level par C++ ke unordered_map ya JavaScript
ke Map ki tarah samajh sakte hain.

Difference ye hai ki Redis ek independent server hai,
jise multiple applications network ke through access kar sakti hain.

Redis ke common use cases:

- Caching
- Session management
- Rate limiting
- Leaderboards
- Pub/Sub
- Message queues
- Temporary data storage

Redis disk persistence bhi support karta hai through RDB and AOF.


## 2. Project Architecture

Is project mein hum Express.js aur Redis use kar rahe hain.

    Client / Postman
           |
           | HTTP Request
           v
    Express Server (Port 3000)
           |
           | Redis Commands over TCP
           v
    Redis Server (Port 6379)
           |
           v
    In-Memory Data Storage

Express ka kaam HTTP requests handle karna hai.

Redis ka kaam data store aur retrieve karna hai.

Express aur Redis dono independent servers hain.


## 3. Project Setup

Required packages install karne ke liye:

```bash
npm install express ioredis
```

Agar Bun use kar rahe hain:

```bash
bun add express ioredis
```

Agar package.json already available hai, toh directly:

```bash
npm install
```

npm automatically package.json mein mentioned dependencies
install kar dega.

ES Modules use karne ke liye package.json mein:

```json
{
    "type": "module"
}
```


## 4. Importing Packages

```javascript
import express from "express";
import Redis from "ioredis";
```

### Express

Express ek Node.js framework hai jo HTTP server aur APIs
banane mein help karta hai.

### ioredis

ioredis ek Redis client library hai.

Ye actual Redis database nahi hai.

Ye Node.js application aur Redis server ke beech
communication karne mein help karti hai.

    Node.js Application
            |
        ioredis
            |
        Redis Server

ioredis aur redis (node-redis) alag npm packages hain.
Dono ka connection syntax different hota hai.


## 5. Creating Express Application

```javascript
const app = express();

app.use(express.json());
```

express() ek Express application create karta hai.

express.json() ek middleware hai jo incoming JSON request
body ko parse karke JavaScript object mein convert karta hai.

Example request body:

```json
{
    "message": "Hello Redis"
}
```

Backend mein message access kar sakte hain:

```javascript
req.body.message
```

Without express.json(), JSON request body automatically
parse nahi hogi.


## 6. Connecting to Redis

```javascript
const redis = new Redis(
    process.env.REDIS_URL || "redis://localhost:6379"
);
```

Yahan redis ek client object hai, actual database nahi.

ioredis default configuration mein automatically Redis
server se connection establish karne ki koshish karta hai.

### Understanding Redis URL

    redis://localhost:6379

- redis:// : Redis connection scheme
- localhost : Redis server ka hostname
- 6379 : Redis server ka default port

### process.env.REDIS_URL

Environment variable se Redis server ka URL mil sakta hai.

Agar REDIS_URL available nahi hai, toh localhost wala
URL use hoga.

Development mein local Redis aur production mein remote
Redis server use kar sakte hain without changing application code.

### Important

Redis server pehle se running hona chahiye.

Agar Redis Docker container mein chal raha hai aur Node.js
host machine par hai, toh Redis ka port host par publish
hona chahiye.

Agar Node.js bhi Docker Compose ke container mein chal raha
hai, toh localhost ki jagah Redis service name use karna
pad sakta hai.

Redis connection fail hone par ECONNREFUSED jaisa error
aa sakta hai.


## 7. Understanding Key-Value Storage

Redis mein data keys ke through access hota hai.

Example:

| Key         | Value         |
|-------------|---------------|
| app:banner  | Welcome       |
| user:101    | Yash          |
| user:102    | Rahul         |
| product:501 | Laptop        |

Har key apne logical Redis database ke andar unique hoti hai.

Same key par SET karne se existing value replace ho jaati hai.

Conceptually:

```cpp
unordered_map<string, string> redis;
```

Redis sirf strings tak limited nahi hai.

Ye multiple data types support karta hai:

- Strings
- Hashes
- Lists
- Sets
- Sorted Sets
- Streams


## 8. Understanding BANNER_KEY

```javascript
const BANNER_KEY = "app:banner";
```

Ye ek JavaScript constant hai jisme Redis key ka naam
store kiya gaya hai.

Is line se Redis mein koi data create nahi hota.

Actual data tab create hoga jab redis.set() execute hoga.

### Colon (:) ka kya meaning hai?

app:banner mein colon sirf ek naming convention hai.

Redis isko ek complete string key maanta hai.

Ye actual folder ya nested object nahi banata.

Examples:

    app:banner
    app:settings
    user:101
    user:102
    product:501
    cart:101

Isse keys ko logically organize karna easy ho jaata hai.


## 9. SET Command — Store Data

```javascript
app.post("/banner", async (req, res) => {

    await redis.set(
        BANNER_KEY,
        req.body.message || "Welcome to Redis learning"
    );

    res.json({ success: true });
});
```

### API Endpoint

    POST http://localhost:3000/banner

Request body:

```json
{
    "message": "Hello Redis"
}
```

### Internal Flow

    Client sends POST request
              |
              v
    Express receives request
              |
              v
    express.json() parses body
              |
              v
    req.body.message
              |
              v
    redis.set("app:banner", "Hello Redis")
              |
              v
    Redis stores key-value pair
              |
              v
    Redis returns OK
              |
              v
    Express sends JSON response

Actual Redis command:

```bash
SET app:banner "Hello Redis"
```

Redis memory:

| Key        | Value       |
|------------|-------------|
| app:banner | Hello Redis |

HTTP response:

```json
{
    "success": true
}
```

### Default Message

```javascript
req.body.message || "Welcome to Redis learning"
```

Agar message undefined, null, empty string ya koi aur
falsy value hai, toh default message store hoga.

### What happens if we call SET again?

```javascript
await redis.set("app:banner", "First Message");

await redis.set("app:banner", "Second Message");
```

Final Redis state:

| Key        | Value          |
|------------|----------------|
| app:banner | Second Message |

Redis same key ke liye duplicate entry create nahi karta.

SET existing value ko replace kar deta hai.

Time Complexity: O(1)


## 10. GET Command — Retrieve Data

```javascript
app.get("/banner", async (req, res) => {

    const message = await redis.get(BANNER_KEY);

    res.json({ message });
});
```

### API Endpoint

    GET http://localhost:3000/banner

Actual Redis command:

```bash
GET app:banner
```

### Internal Flow

    Client sends GET request
              |
              v
    Express receives request
              |
              v
    redis.get("app:banner")
              |
              v
    Redis searches for exact key
              |
              v
    Redis returns stored value
              |
              v
    Express sends JSON response

Response:

```json
{
    "message": "Hello Redis"
}
```

### What if the key does not exist?

Redis GET returns null.

Response:

```json
{
    "message": null
}
```

### GET ko key kaise pata chalti hai?

Humne backend mein pehle se key define kar rakhi hai.

```javascript
const BANNER_KEY = "app:banner";
```

POST aur GET dono same key use karte hain.

```javascript
await redis.set(BANNER_KEY, "Hello Redis");

await redis.get(BANNER_KEY);
```

Client ko Redis key bhejne ki zarurat nahi hai.

Backend khud Redis ko exact key provide karta hai.

Time Complexity: O(1)


## 11. DEL Command — Delete Data

```javascript
app.delete("/banner", async (req, res) => {

    await redis.del(BANNER_KEY);

    res.json({ success: true });
});
```

### API Endpoint

    DELETE http://localhost:3000/banner

Actual Redis command:

```bash
DEL app:banner
```

Before deletion:

| Key        | Value       |
|------------|-------------|
| app:banner | Hello Redis |

After deletion:

    Redis Memory: Empty

DEL key aur uski associated value dono remove kar deta hai.

### Return Value of DEL

For a single key:

- 1 : Key successfully deleted.
- 0 : Key already exist nahi karti thi.

Current implementation DEL ki return value check nahi karti.

Isliye key exist na karne par bhi success: true return hoga,
provided Redis command successfully execute ho.

Improved version:

```javascript
app.delete("/banner", async (req, res) => {

    const deleted = await redis.del(BANNER_KEY);

    res.json({
        success: Boolean(deleted),
        deleted
    });
});
```

Time Complexity:

O(N), where N is the number of keys being deleted.

Single string key ke liye O(1).


## 12. EXISTS Command — Check Key

```javascript
app.get("/banner/exists", async (req, res) => {

    const exists = await redis.exists(BANNER_KEY);

    res.json({
        exists: Boolean(exists),
        data: exists
    });
});
```

### API Endpoint

    GET http://localhost:3000/banner/exists

Actual Redis command:

```bash
EXISTS app:banner
```

EXISTS value retrieve nahi karta.

Ye check karta hai ki given key Redis mein available hai
ya nahi.

For a single key:

- 1 : Key exists.
- 0 : Key does not exist.

### Why Boolean(exists)?

Redis number return karta hai.

JavaScript mein:

```javascript
Boolean(1); // true
Boolean(0); // false
```

Isliye numeric response ko boolean mein convert kiya.

If key exists:

```json
{
    "exists": true,
    "data": 1
}
```

If key does not exist:

```json
{
    "exists": false,
    "data": 0
}
```

Yahan data actual banner message nahi hai.

Ye Redis EXISTS command ka numeric result hai.

EXISTS multiple keys bhi accept karta hai:

```javascript
await redis.exists("user:101", "user:102");
```

Ye existing keys ki count return karega.

Time Complexity: O(N), where N is number of supplied keys.


## 13. Why async and await?

Redis ek separate server hai.

Jab Node.js Redis ko command bhejta hai, toh response
network ke through aata hai.

```javascript
const message = await redis.get(BANNER_KEY);
```

redis.get() ek Promise return karta hai.

await us Promise ke resolve hone ka wait karta hai.

Without await:

```javascript
const message = redis.get(BANNER_KEY);
```

Yahan message actual stored value nahi, Promise hoga.

With await:

```javascript
const message = await redis.get(BANNER_KEY);
```

Yahan message actual stored value ya null hoga.

await poore Node.js server ko block nahi karta.

Current async function temporarily suspend hota hai aur
Node.js doosri requests handle kar sakta hai.


## 14. Complete Request Lifecycle

Initially Redis mein app:banner key available nahi hai.

### Step 1: GET

    GET /banner

Response:

```json
{
    "message": null
}
```

### Step 2: POST

    POST /banner

Body:

```json
{
    "message": "Learning Redis"
}
```

Redis state:

    app:banner -> Learning Redis

### Step 3: GET

    GET /banner

Response:

```json
{
    "message": "Learning Redis"
}
```

### Step 4: EXISTS

    GET /banner/exists

Response:

```json
{
    "exists": true,
    "data": 1
}
```

### Step 5: DELETE

    DELETE /banner

Redis state:

    Empty

### Step 6: EXISTS

    GET /banner/exists

Response:

```json
{
    "exists": false,
    "data": 0
}
```


## 15. Multiple Users in Redis

Abhi hum ek global banner store kar rahe hain.

Isliye ek fixed key sufficient hai.

Lekin multiple users ke liye same key use nahi kar sakte.

Wrong approach:

```javascript
await redis.set("user", "Yash");
await redis.set("user", "Rahul");
await redis.set("user", "Aman");
```

Final state:

    user -> Aman

Previous values overwrite ho jaayengi.

### Correct Approach: Dynamic Keys

```javascript
await redis.set("user:101", "Yash");
await redis.set("user:102", "Rahul");
await redis.set("user:103", "Aman");
```

Redis state:

| Key      | Value |
|----------|-------|
| user:101 | Yash  |
| user:102 | Rahul |
| user:103 | Aman  |

Har user ki unique ID ko key ka part bana dete hain.

### Dynamic POST Route

```javascript
app.post("/user", async (req, res) => {

    const { id, name } = req.body;

    const key = `user:${id}`;

    await redis.set(key, name);

    res.json({ success: true });
});
```

Request body:

```json
{
    "id": "101",
    "name": "Yash"
}
```

Generated Redis key:

    user:101

### Dynamic GET Route

```javascript
app.get("/user/:id", async (req, res) => {

    const id = req.params.id;

    const key = `user:${id}`;

    const name = await redis.get(key);

    res.json({ name });
});
```

Request:

    GET /user/101

Internal flow:

    req.params.id = "101"
              |
              v
    key = "user:101"
              |
              v
    redis.get("user:101")
              |
              v
    Yash

Same ID se har baar same key generate hogi.

Isko deterministic key generation kehte hain.

Real applications mein private user data access karne se
pehle authentication aur authorization check karna zaroori hai.


## 16. Do We Store Redis Keys in MongoDB?

Generally nahi.

MongoDB mein user ki unique ID already available hoti hai.

MongoDB document:

```json
{
    "_id": "101",
    "name": "Yash"
}
```

Note: Yahan simplicity ke liye string ID use ki hai.
MongoDB commonly ObjectId use karta hai.

Redis key:

    user:101

Backend mein:

```javascript
const key = `user:${id}`;
```

Redis key ko separately MongoDB mein store karne ki
zarurat nahi hai.

Hum key generate karne ka pattern fix kar dete hain.

Common key patterns:

| Resource        | Key Pattern       |
|-----------------|-------------------|
| User profile    | user:{id}         |
| Product details | product:{id}      |
| Shopping cart   | cart:{userId}     |
| User posts      | posts:{userId}    |
| Global banner   | app:banner        |

Kuch special use cases mein key mappings separately
maintain ki ja sakti hain, lekin basic caching mein
iski zarurat nahi hoti.


## 17. Does Redis Use Hashing?

Haan, Redis internally key lookup ke liye hash table
use karta hai.

Conceptually:

    GET user:101
          |
          v
    Internal Hash Function
          |
          v
    Locate Hash Table Entry
          |
          v
    Compare Exact Key
          |
          v
    Return Stored Value

Redis hash collisions ko bhi internally handle karta hai.

Ye concept C++ ke unordered_map jaisa hai.

Isi wajah se key lookup generally O(1) hota hai.

Application developer ko har key manually hash karne
ki zarurat nahi hoti.


## 18. Application-Level Hashed Keys

Kabhi-kabhi complex queries ko cache karne ke liye
application khud hash generate karti hai.

Example:

```javascript
import crypto from "node:crypto";

const filters = {
    category: "laptop",
    brand: "HP",
    sort: "price"
};

const hash = crypto
    .createHash("sha256")
    .update(JSON.stringify(filters))
    .digest("hex");

const key = `products:${hash}`;
```

Complex input se fixed-length hash generate ho jaata hai.

Same serialized input se same hash generate hoga.

Important:

Object properties ka order change hone se JSON.stringify()
ka output change ho sakta hai.

Isliye complex queries ke liye input normalize karke
stable serialization use karna useful hota hai.

Hashing encryption nahi hai aur authorization ka
replacement bhi nahi hai.

### Do Not Confuse These Concepts

| Concept | Meaning |
|---------|---------|
| Normal key | user:101 |
| Hashed key | Application-generated hash |
| Internal hashing | Redis key lookup mechanism |
| Redis Hash | Redis ka field-value data type |


## 19. Storing JavaScript Objects

Redis SET command JavaScript object directly store nahi karta.

Object ko JSON string mein convert kar sakte hain.

```javascript
const user = {
    id: 101,
    name: "Yash",
    role: "student"
};

await redis.set(
    `user:${user.id}`,
    JSON.stringify(user)
);
```

Redis state:

    Key: user:101

    Value:
    {"id":101,"name":"Yash","role":"student"}

Retrieve karte waqt:

```javascript
const data = await redis.get("user:101");

const user = data === null
    ? null
    : JSON.parse(data);
```

JSON.stringify():

    JavaScript Object -> JSON String

JSON.parse():

    JSON String -> JavaScript Object

Redis Hashes bhi structured data store karne ka
alternative provide karte hain.


## 20. Redis Hash Data Type

Redis Hash ek Redis key ke andar multiple field-value
pairs store karne deta hai.

```javascript
await redis.hset("user:101", {
    name: "Yash",
    role: "student"
});
```

Conceptual structure:

    user:101
        |
        |-- name : Yash
        |-- role : student

Specific field retrieve karna:

```javascript
const name = await redis.hget("user:101", "name");
```

Complete hash retrieve karna:

```javascript
const user = await redis.hgetall("user:101");
```

Redis Hash ke field values generally strings ke form
mein return hote hain.

JSON string approach mein poora object retrieve aur parse
karna padta hai.

Redis Hash mein individual fields access aur update
kar sakte hain.


## 21. Redis with MongoDB — Cache Aside Pattern

MongoDB primary database ho sakta hai aur Redis
frequently accessed data ke liye cache.

    Client
       |
       v
    Express Backend
       |
       v
    Check Redis
       |
       |-----------------------|
       v                       v
    Cache Hit              Cache Miss
       |                       |
       v                       v
    Return Data          Query MongoDB
                               |
                               v
                         Store in Redis
                               |
                               v
                         Return Data

Example:

```javascript
app.get("/user/:id", async (req, res) => {

    const id = req.params.id;
    const key = `user:${id}`;

    // Check Redis first
    const cachedUser = await redis.get(key);

    if (cachedUser !== null) {
        return res.json(JSON.parse(cachedUser));
    }

    // Cache miss: Fetch from MongoDB
    const user = await User.findById(id);

    if (!user) {
        return res.status(404).json({
            message: "User not found"
        });
    }

    // Cache for 60 seconds
    await redis.set(
        key,
        JSON.stringify(user),
        "EX",
        60
    );

    return res.json(user);
});
```

Note: User ek Mongoose model hai jo separately define
aur import karna hoga. Ye example conceptual hai.

### Cache Hit

Requested data Redis mein available hai.

MongoDB query avoid ho jaati hai.

### Cache Miss

Requested data Redis mein available nahi hai.

MongoDB se data fetch karke Redis mein store karte hain.

### Cache Invalidation

Agar MongoDB mein user update hota hai, toh Redis mein
old cached data ho sakta hai.

Isliye database update ke baad corresponding cached
key delete ya update karni pad sakti hai.

```javascript
await redis.del(`user:${id}`);
```

Next request fresh data MongoDB se fetch karegi.


## 22. TTL — Time To Live

Normally SET command se stored key automatically expire
nahi hoti unless expiration configure ki gayi ho.

Redis mein key ki lifetime set kar sakte hain.

```javascript
await redis.set(
    "app:banner",
    "Welcome",
    "EX",
    60
);
```

EX ka meaning expiration in seconds hai.

Ye key approximately 60 seconds baad expire ho jaayegi.

Existing key par expiration set karna:

```javascript
await redis.expire("app:banner", 60);
```

Remaining lifetime check karna:

```javascript
const ttl = await redis.ttl("app:banner");
```

TTL return values:

- Positive number: Remaining seconds.
- 0: Less than one second remaining.
- -1: Key exists but no expiration is configured.
- -2: Key does not exist.

TTL caching aur temporary data ke liye useful hai.

Note: Memory eviction policies ya manual deletion ki
wajah se key expiration se pehle bhi remove ho sakti hai.


## 23. Starting Express Server

```javascript
app.listen(3000, () => {
    console.log(
        "Server is running on http://localhost:3000"
    );
});
```

Express server port 3000 par HTTP requests accept karega.

Redis server port 6379 par Redis commands accept karega.

Dono ke ports different hain kyunki dono independent
network services hain.

Express server start hone ka matlab ye guarantee nahi hai
ki Redis connection bhi successfully establish ho gaya hai.


## 24. Complete Project Code

```javascript
import express from "express";
import Redis from "ioredis";

const app = express();

app.use(express.json());

const redis = new Redis(
    process.env.REDIS_URL || "redis://localhost:6379"
);

const BANNER_KEY = "app:banner";

// Store or update banner
app.post("/banner", async (req, res) => {

    await redis.set(
        BANNER_KEY,
        req.body.message || "Welcome to Redis learning"
    );

    res.json({ success: true });
});

// Retrieve banner
app.get("/banner", async (req, res) => {

    const message = await redis.get(BANNER_KEY);

    res.json({ message });
});

// Delete banner
app.delete("/banner", async (req, res) => {

    await redis.del(BANNER_KEY);

    res.json({ success: true });
});

// Check whether banner exists
app.get("/banner/exists", async (req, res) => {

    const exists = await redis.exists(BANNER_KEY);

    res.json({
        exists: Boolean(exists),
        data: exists
    });
});

// Start HTTP server
app.listen(3000, () => {

    console.log(
        "Server is running on http://localhost:3000"
    );

});
```


## 25. API Endpoints Summary

| Method | Endpoint       | Redis Command | Purpose        |
|--------|----------------|---------------|----------------|
| POST   | /banner        | SET           | Store/update   |
| GET    | /banner        | GET           | Retrieve       |
| DELETE | /banner        | DEL           | Delete         |
| GET    | /banner/exists | EXISTS        | Check existence|


## 26. Testing Redis Directly Using Docker

Agar Redis Docker container ka naam redis-learning hai:

```bash
docker exec -it redis-learning redis-cli
```

Ab hum directly Redis server ke andar commands execute
kar sakte hain.

Check connection:

```bash
PING
```

Response:

    PONG

Store value:

```bash
SET app:banner "Hello Redis"
```

Retrieve value:

```bash
GET app:banner
```

Check existence:

```bash
EXISTS app:banner
```

Check data type:

```bash
TYPE app:banner
```

Check remaining lifetime:

```bash
TTL app:banner
```

List keys in local learning environment:

```bash
KEYS *
```

Production mein KEYS * avoid karna chahiye kyunki large
datasets par ye Redis ko block kar sakta hai.

Instead, SCAN use kar sakte hain:

```bash
SCAN 0
```

Complete iteration ke liye returned cursor ko next SCAN
command mein pass karte hain until cursor 0 return ho.

Delete banner:

```bash
DEL app:banner
```

Exit Redis CLI:

```bash
exit
```


## 27. Redis Command Cheat Sheet

| Command | Purpose               | Return Value         |
|---------|-----------------------|----------------------|
| SET     | Store/update value    | OK                   |
| GET     | Retrieve string      | String or null       |
| DEL     | Delete keys          | Deleted keys count   |
| EXISTS  | Check keys           | Existing keys count  |
| EXPIRE  | Set expiration       | 1 or 0               |
| TTL     | Remaining lifetime   | Seconds / -1 / -2    |
| TYPE    | Check data type      | Data type or none    |
| HSET    | Store hash fields    | New fields count     |
| HGET    | Retrieve hash field  | String or null       |
| HGETALL | Retrieve entire hash | All fields and values|
| PING    | Check connectivity   | PONG                 |
| SCAN    | Iterate over keys    | Cursor and keys      |


## 28. Current Project Limitations

Ye project Redis fundamentals learn karne ke liye hai.

Production-ready application ke liye additional
improvements required hain:

- Request body validation.
- Redis connection error handling.
- API error handling.
- Authentication and authorization.
- Appropriate TTL and cache invalidation.
- Secure Redis connection and credentials.
- Graceful shutdown.
- Logging and monitoring.

Current project mein banner global hai.

Isliye POST /banner hit karne wala client same banner
update karega jo GET /banner se sabko milega.

Per-user banner ke liye dynamic key use kar sakte hain:

    user:101:banner
    user:102:banner


## 29. Key Takeaways

1. Redis ek independent in-memory data store hai.

2. ioredis ek client library hai, actual database nahi.

3. Express HTTP requests handle karta hai aur ioredis
   Redis server ko commands bhejta hai.

4. Redis data ko keys ke through access karta hai.

5. Same key par SET karne se existing value overwrite hoti hai.

6. GET missing key ke liye null return karta hai.

7. DEL deleted keys ki count return karta hai.

8. EXISTS existing keys ki count return karta hai.

9. Multiple users ke liye dynamic keys generate karte hain.

10. Redis keys ko generally MongoDB mein separately
    store karne ki zarurat nahi hoti.

11. Redis internally hashing use karta hai.

12. Application-level hashing aur Redis Hash data type
    alag concepts hain.

13. Objects ko JSON.stringify() se serialize kar sakte hain.

14. TTL se temporary cached data automatically expire
    karwa sakte hain.

15. Redis caching se primary database par unnecessary
    requests reduce ho sakti hain.


## 30. Official Documentation

- Redis: https://redis.io/docs/latest/
- Redis Commands: https://redis.io/docs/latest/commands/
- ioredis: https://github.com/redis/ioredis
- Express: https://expressjs.com/

---

Learning Progress: Redis Day 1 — Connection, Key-Value
Storage, Basic Commands, Dynamic Keys and Caching Fundamentals.
