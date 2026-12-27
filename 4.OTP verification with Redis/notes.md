
# Redis OTP Verification System with TTL

> Learn how to build a temporary OTP verification system using Redis, TTL, Express.js and ioredis.

---

## Table of Contents

- Introduction
- Why Redis for OTP Verification?
- Understanding TTL
- System Architecture
- Project Setup
- Complete Source Code
- Code Explanation
- Redis Commands
- API Testing
- Storing Metadata in Redis
- Production Best Practices
- Redis vs MongoDB
- Key Takeaways

---

## 1. Introduction

OTP stands for One-Time Password.

OTP ek temporary password hota hai jiska use user ki
identity verify karne ke liye kiya jata hai.

OTP ka use commonly in situations mein hota hai:

- User Login
- User Registration
- Email Verification
- Phone Number Verification
- Password Reset
- Two-Factor Authentication (2FA)

OTP ki kuch important properties hoti hain:

- OTP temporary hota hai.
- OTP limited time ke liye valid hota hai.
- Successful verification ke baad OTP invalid ho jana chahiye.
- User unlimited verification attempts nahi kar sakta.

In requirements ko implement karne ke liye Redis ek
suitable solution hai.

---

## 2. Why Redis for OTP Verification?

Sabse pehle samajhte hain ki OTP ko MongoDB ya PostgreSQL
mein store karne ki jagah Redis mein kyu store karte hain.

### 2.1 OTP is Temporary Data

OTP ko permanently store karne ki zarurat nahi hoti.

For example:

    Phone: 9999999999
    OTP: 456789
    Validity: 30 seconds

30 seconds ke baad OTP ka koi use nahi hai.

Redis temporary data ko manage karne ke liye suitable hai.

### 2.2 Automatic Expiration

Redis mein kisi bhi key ke saath expiration time
set kar sakte hain.

```javascript
await redis.set("otp:9999999999", "456789", "EX", 30);
```

Is command ke baad OTP sirf 30 seconds tak valid rahega.

Expiration ke baad Redis automatically key ko remove
kar deta hai.

Humein manually cleanup logic ya cron job likhne
ki zarurat nahi hoti.

### 2.3 Reduce Main Database Load

Agar OTP MongoDB mein store karte hain, toh generally
following operations perform karne padenge:

1. OTP generate hone par database write.
2. OTP verification par database read.
3. OTP verify hone par database delete.

Agar 1 lakh users ek baar OTP generate aur successfully
verify karte hain, toh approximately 3 lakh OTP-related
database operations ho sakte hain.

Redis use karne par ye operations main database ki jagah
Redis handle karta hai.

Important:

Redis bhi ek database hai. Hum database operations
eliminate nahi kar rahe hain. Hum temporary data ka
workload main database se Redis par shift kar rahe hain.

### 2.4 Fast Read and Write Operations

Redis primarily data ko RAM mein store karta hai.

Isliye Redis mein generally read aur write operations
low latency ke saath perform hote hain.

OTP verification jaise frequent operations ke liye
ye useful hai.

---

## 3. Understanding TTL (Time To Live)

TTL ka full form Time To Live hai.

TTL decide karta hai ki koi Redis key kitni der tak
valid rahegi.

Example:

```javascript
await redis.set("name", "Yash", "EX", 30);
```

Yahan:

| Parameter | Meaning |
|-----------|---------|
| name | Redis key |
| Yash | Redis value |
| EX | Expiration in seconds |
| 30 | Expiration duration |

### TTL Lifecycle

```text
Time       Key Status       Remaining TTL
-----------------------------------------
0 sec      Available        30 sec
10 sec     Available        20 sec
20 sec     Available        10 sec
30 sec     Expired          Not available
```

Redis expired key ko read karne par available nahi
maanega, chahe internal physical cleanup baad mein ho.

### EX vs PX

Redis expiration seconds aur milliseconds dono
mein support karta hai.

```javascript
// Expiration in seconds
await redis.set("key1", "value", "EX", 30);

// Expiration in milliseconds
await redis.set("key2", "value", "PX", 30000);
```

Dono keys ki validity 30 seconds hai.

### Checking Remaining TTL

```javascript
const ttl = await redis.ttl("key1");

console.log(ttl);
```

Redis TTL command ke possible results:

| Return Value | Meaning |
|--------------|---------|
| Positive number | Remaining seconds |
| 0 | Less than approximately one second remaining |
| -1 | Key exists but has no expiration |
| -2 | Key does not exist or has expired |

Example:

```javascript
await redis.set("test", "hello");

console.log(await redis.ttl("test"));
// -1

console.log(await redis.ttl("unknown"));
// -2
```

Milliseconds mein remaining TTL check karne ke liye:

```javascript
await redis.pttl("key1");
```

---

## 4. System Architecture

Is project mein hum Express.js ko backend server
aur Redis ko temporary OTP storage ke liye use karenge.

```mermaid
flowchart TD
    A[Client requests OTP] --> B[Express Backend]
    B --> C[Generate OTP]
    C --> D[Store OTP in Redis with TTL]
    C --> E[Send OTP to User]
    E --> F[User submits OTP]
    F --> G[Backend fetches OTP from Redis]
    G --> H{OTP exists?}
    H -->|No| I[OTP expired or not found]
    H -->|Yes| J{OTP matches?}
    J -->|No| K[Invalid OTP]
    J -->|Yes| L[Delete OTP]
    L --> M[Verification Successful]
```

Note:

Is learning project mein OTP directly API response
mein return karenge.

Actual production application mein OTP SMS ya email
service ke through send kiya jata hai.

---

## 5. Project Setup

### Prerequisites

- Node.js or Bun
- Docker
- Docker Compose
- Redis
- Basic Express.js knowledge

### Folder Structure

```text
RedisLearning/
|
|-- docker-compose.yml
|
|-- 04.OTP-Verification/
    |
    |-- src/
    |   |-- index.js
    |
    |-- package.json
    |-- README.md
```

### Step 1: Start Redis

Agar Redis already Docker Compose mein configured hai:

```bash
docker compose up -d
```

Running containers check karo:

```bash
docker ps
```

Agar Redis configured nahi hai, toh following basic
Docker Compose configuration use kar sakte hain.

```yaml
services:
  redis:
    image: redis:7-alpine
    container_name: redis-learning
    ports:
      - "127.0.0.1:6379:6379"
```

Ye configuration local development ke liye hai.

### Step 2: Initialize Project

```bash
mkdir 04.OTP-Verification

cd 04.OTP-Verification

npm init -y
```

### Step 3: Install Dependencies

Using npm:

```bash
npm install express ioredis

npm install -D nodemon
```

Alternatively, using Bun:

```bash
bun add express ioredis

bun add -d nodemon
```

### Step 4: Configure package.json

Existing package.json mein following fields add karo:

```json
{
  "type": "module",
  "scripts": {
    "start": "node src/index.js",
    "dev": "nodemon src/index.js"
  }
}
```

`type: "module"` ki wajah se hum ES Module syntax
use kar sakte hain.

```javascript
import express from "express";
import Redis from "ioredis";
```

### Step 5: Create Source File

```bash
mkdir src

touch src/index.js
```

---

## 6. Complete Source Code

File: `src/index.js`

```javascript
import express from "express";
import Redis from "ioredis";

const app = express();

app.use(express.json());

// Redis connection
const redis = new Redis(
    process.env.REDIS_URL || "redis://localhost:6379"
);

// Helper function to generate Redis key
const otpKey = (phone) => {
    return `otp:${phone}`;
};

// Route 1: Generate and store OTP
app.post("/otp/send", async (req, res) => {

    const { phone } = req.body;

    // Generate a six-digit OTP
    const otp = Math.floor(
        100000 + Math.random() * 900000
    ).toString();

    // Store OTP with 30 seconds expiration
    await redis.set(
        otpKey(phone),
        otp,
        "EX",
        30
    );

    // OTP returned only for learning/testing
    res.json({
        message: "OTP sent",
        otp
    });
});

// Route 2: Verify OTP
app.post("/otp/verify", async (req, res) => {

    const { phone, otp } = req.body;

    // Fetch saved OTP from Redis
    const savedOtp = await redis.get(otpKey(phone));

    // Check if OTP exists
    if (!savedOtp) {
        return res.status(400).json({
            message: "OTP expired or not found"
        });
    }

    // Check whether OTP matches
    if (savedOtp !== String(otp)) {
        return res.status(400).json({
            message: "Invalid OTP"
        });
    }

    // Delete OTP after successful verification
    await redis.del(otpKey(phone));

    // Send success response
    res.json({
        message: "OTP verified successfully"
    });
});

// Route 3: Check remaining OTP TTL
app.get("/otp/ttl/:phone", async (req, res) => {

    const { phone } = req.params;

    const ttl = await redis.ttl(otpKey(phone));

    // Key does not exist or has expired
    if (ttl === -2) {
        return res.status(400).json({
            message: "OTP expired or not found"
        });
    }

    res.status(200).json({
        ttl
    });
});

// Start Express server
app.listen(3000, () => {
    console.log(
        "Server started at http://localhost:3000"
    );
});
```

Note:

Ye basic educational implementation hai.
Production authentication ke liye additional validation,
security, error handling aur atomic operations required hain.

---

## 7. Code Explanation

### 7.1 Creating Express Server

```javascript
const app = express();

app.use(express.json());
```

`express()` Express application create karta hai.

`express.json()` ek middleware hai jo incoming JSON
request body ko parse karta hai.

For example, client sends:

```json
{
    "phone": "9999999999"
}
```

Middleware ki wajah se hum backend mein data access
kar sakte hain:

```javascript
const { phone } = req.body;
```

---

### 7.2 Connecting Redis

```javascript
const redis = new Redis(
    process.env.REDIS_URL || "redis://localhost:6379"
);
```

`ioredis` ek Redis client library hai.

Ye Node.js application ko Redis server ke saath
communicate karne mein help karti hai.

`6379` Redis ka default port hai.

Connection URL:

```text
redis://localhost:6379
```

Yahan:

- redis:// : Redis protocol
- localhost : Redis server ka host
- 6379 : Redis server ka port

Agar environment variable REDIS_URL available hai,
toh application us URL ko use karegi.

Otherwise local Redis connection use hoga.

---

### 7.3 Why Do We Need a Helper Function?

```javascript
const otpKey = (phone) => {
    return `otp:${phone}`;
};
```

Redis ek key-value database hai.

Humein har phone number ke OTP ke liye ek unique
key generate karni hogi.

Example:

```javascript
otpKey("9999999999");
```

Output:

```text
otp:9999999999
```

Redis ke andar data kuch is tarah dikhega:

| Key | Value |
|-----|-------|
| otp:9999999999 | 456789 |
| otp:8888888888 | 123456 |
| otp:7777777777 | 654321 |

### Why Use the otp: Prefix?

Redis mein different types ka data store ho sakta hai.

```text
otp:9999999999
session:user123
cache:products
rate-limit:user123
app:banner
```

Prefixes use karne se keys organized rehti hain aur
different features ke beech key collision ka risk
kam hota hai.

Is approach ko key namespacing bhi kehte hain.

Helper function use karne ka advantage ye hai ki
har route mein same key format maintain hota hai.

---

### 7.4 Generating a Six-Digit OTP

```javascript
const otp = Math.floor(
    100000 + Math.random() * 900000
).toString();
```

Is expression ko step by step samajhte hain.

`Math.random()` ek random decimal number generate
karta hai jo 0 se lekar 1 se chhota hota hai.

```javascript
Math.random();

// Example: 0.456789
```

Multiply by 900000:

```text
0.456789 * 900000 = 411110.1
```

Add 100000:

```text
411110.1 + 100000 = 511110.1
```

Apply Math.floor():

```text
511110
```

Convert to string:

```text
"511110"
```

Possible OTP range:

```text
100000 to 999999
```

String mein convert isliye karte hain kyunki Redis GET
normally stored string value return karta hai.

Important:

Math.random() cryptographically secure nahi hai.
Ye sirf learning purpose ke liye use kiya gaya hai.

---

### 7.5 Storing OTP in Redis

```javascript
await redis.set(
    otpKey(phone),
    otp,
    "EX",
    30
);
```

Assume:

```javascript
phone = "9999999999";
otp = "456789";
```

Actual Redis command equivalent:

```bash
SET otp:9999999999 456789 EX 30
```

Redis ke andar:

```text
Key   : otp:9999999999
Value : 456789
TTL   : 30 seconds
```

`await` ensure karta hai ki Redis operation complete
hone ke baad hi next statement execute ho.

### What Happens If User Requests OTP Again?

Redis SET existing key ki value overwrite kar deta hai.

First request:

```text
otp:9999999999 = 456789
TTL = 30 seconds
```

Second request:

```text
otp:9999999999 = 987654
TTL = 30 seconds
```

Old OTP invalid ho jayega aur new OTP ke saath
expiration timer reset ho jayega.

---

### 7.6 Fetching OTP from Redis

```javascript
const savedOtp = await redis.get(otpKey(phone));
```

Redis GET command given key ki value return karta hai.

Agar key available hai:

```javascript
savedOtp = "456789";
```

Agar key expire ho chuki hai ya exist nahi karti:

```javascript
savedOtp = null;
```

Isliye hum following condition check karte hain:

```javascript
if (!savedOtp) {
    return res.status(400).json({
        message: "OTP expired or not found"
    });
}
```

---

### 7.7 Verifying OTP

```javascript
if (savedOtp !== String(otp)) {
    return res.status(400).json({
        message: "Invalid OTP"
    });
}
```

Redis GET string return karta hai.

Lekin client OTP ko number ya string dono formats
mein bhej sakta hai.

Example:

```javascript
const savedOtp = "456789";
const otp = 456789;

console.log(savedOtp === otp);
// false

console.log(savedOtp === String(otp));
// true
```

Strict equality operator data type bhi compare karta hai.

String conversion ki wajah se unnecessary type mismatch
avoid ho jata hai.

Production mein OTP input ko properly validate bhi
karna chahiye.

---

### 7.8 Why Delete OTP After Verification?

```javascript
await redis.del(otpKey(phone));
```

OTP ka full form One-Time Password hai.

Iska matlab successful verification ke baad same OTP
dobara use nahi hona chahiye.

Agar hum OTP delete nahi karenge, toh TTL expire hone
tak same OTP potentially dobara verify ho sakta hai.

Isliye successful verification ke baad OTP delete
karna important hai.

```text
Before verification:

otp:9999999999 = 456789

After successful verification:

otp:9999999999 = Not Found
```

Important:

Production mein GET, comparison aur DEL ko atomic
banana chahiye, kyunki separate operations ke beech
concurrent requests aa sakti hain.

---

### 7.9 Why return res.json() Instead of res.json()?

`res.json()` aur `return` ka kaam different hai.

- res.json() client ko response send karta hai.
- return current function ki execution stop karta hai.

Example without return:

```javascript
if (!savedOtp) {
    res.status(400).json({
        message: "OTP expired"
    });
}

res.json({
    message: "OTP verified"
});
```

Problem:

Pehla response send hone ke baad bhi function aage
execute hoga aur second response send karne ki
koshish karega.

Possible error:

```text
Cannot set headers after they are sent to the client
```

Correct approach:

```javascript
if (!savedOtp) {
    return res.status(400).json({
        message: "OTP expired"
    });
}

res.json({
    message: "OTP verified"
});
```

Ab agar OTP expire hai, toh response send hoga aur
function wahi terminate ho jayega.

Last statement mein return optional hai, kyunki
uske baad koi code execute nahi hona hai.

Is pattern ko Early Return ya Guard Clause kehte hain.

---

### 7.10 Why Delete OTP Before Sending Response?

Incorrect order:

```javascript
res.json({
    message: "OTP verified successfully"
});

await redis.del(otpKey(phone));
```

Isme client ko success response pehle mil jayega.

Agar uske baad Redis deletion fail ho jata hai,
toh client ko success mil chuka hoga lekin OTP
abhi bhi available ho sakta hai.

Better order:

```javascript
await redis.del(otpKey(phone));

res.json({
    message: "OTP verified successfully"
});
```

Pehle required operation complete karo, uske baad
success response send karo.

Ye order improve karta hai, lekin concurrent
verification ki race condition ko independently
solve nahi karta.

---

### 7.11 Checking Remaining OTP TTL

```javascript
const ttl = await redis.ttl(
    otpKey(req.params.phone)
);
```

Is route ka purpose remaining OTP validity
check karna hai.

Request:

```http
GET /otp/ttl/9999999999
```

Possible response:

```json
{
    "ttl": 18
}
```

Iska matlab OTP approximately 18 seconds tak
aur valid hai.

Agar OTP expire ho gaya:

```javascript
ttl === -2
```

Frontend is TTL ko countdown timer display karne
ke liye use kar sakta hai.

```text
Enter OTP

OTP expires in 00:18
```

Note:

Frontend countdown sirf UI ke liye hai.
Actual OTP validity backend aur Redis decide karenge.

---

## 8. Important Redis Commands

| Command | Purpose |
|---------|---------|
| SET | Key-value store karna |
| GET | Key ki value fetch karna |
| DEL | Key delete karna |
| TTL | Remaining expiry in seconds |
| PTTL | Remaining expiry in milliseconds |
| EXPIRE | Existing key par expiry set karna |
| EXISTS | Check whether key exists |
| INCR | Counter increment karna |
| PERSIST | Key ki expiration remove karna |

### SET

```javascript
await redis.set("name", "Yash");
```

### GET

```javascript
const value = await redis.get("name");
```

### DEL

```javascript
await redis.del("name");
```

### TTL

```javascript
const ttl = await redis.ttl("name");
```

### EXPIRE

```javascript
await redis.expire("name", 30);
```

### EXISTS

```javascript
const exists = await redis.exists("name");

console.log(exists);
```

Return value:

- 1: Given key exists.
- 0: Given key does not exist.

For multiple keys, EXISTS returns the number of
existing keys.

### INCR

```javascript
await redis.incr("attempts:user123");
```

Counter ki value increment ho jayegi.

Agar key exist nahi karti, toh Redis initially
zero maan kar value ko 1 kar deta hai.

### PERSIST

```javascript
await redis.persist("name");
```

Ye existing key ka expiration remove kar deta hai.

---

## 9. API Testing

### Start the Server

```bash
npm run dev
```

Or using Bun:

```bash
bun run dev
```

Server URL:

```text
http://localhost:3000
```

API testing ke liye Postman, Thunder Client,
Bruno ya curl use kar sakte hain.

### API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /otp/send | Generate OTP |
| POST | /otp/verify | Verify OTP |
| GET | /otp/ttl/:phone | Check remaining TTL |

---

### Test 1: Generate OTP

Method: POST

URL:

```text
http://localhost:3000/otp/send
```

Request body:

```json
{
    "phone": "9999999999"
}
```

Example response:

```json
{
    "message": "OTP sent",
    "otp": "456789"
}
```

Status: 200 OK

Actual OTP randomly generate hoga.

---

### Test 2: Check OTP TTL

Method: GET

URL:

```text
http://localhost:3000/otp/ttl/9999999999
```

Example response:

```json
{
    "ttl": 24
}
```

Kuch seconds baad same request send karo.

```json
{
    "ttl": 17
}
```

TTL continuously decrease ho raha hai.

---

### Test 3: Verify Correct OTP

Method: POST

URL:

```text
http://localhost:3000/otp/verify
```

Request body:

```json
{
    "phone": "9999999999",
    "otp": "456789"
}
```

Response:

```json
{
    "message": "OTP verified successfully"
}
```

Status: 200 OK

Successful verification ke baad Redis key
delete ho jayegi.

---

### Test 4: Verify Incorrect OTP

Pehle ek fresh OTP generate karo.

Uske baad intentionally incorrect OTP send karo.

```json
{
    "phone": "9999999999",
    "otp": "111111"
}
```

Response:

```json
{
    "message": "Invalid OTP"
}
```

Status: 400 Bad Request

Incorrect verification ke baad OTP delete nahi hoga.

---

### Test 5: Verify Expired OTP

1. Generate a fresh OTP.
2. Wait for more than 30 seconds.
3. Send verification request.

Response:

```json
{
    "message": "OTP expired or not found"
}
```

Status: 400 Bad Request

---

### Test 6: Reuse an Already Verified OTP

1. Generate an OTP.
2. Verify it successfully.
3. Submit the same OTP again.

Response:

```json
{
    "message": "OTP expired or not found"
}
```

Kyunki successful verification ke baad OTP
delete ho chuka hai.

---

### Test 7: Request OTP Again

1. Generate first OTP.
2. Generate another OTP for the same phone.
3. Check the remaining TTL.
4. Verify using the latest OTP.

New OTP existing value ko overwrite karega
aur TTL reset ho jayega.

Random generation ki wajah se occasionally same
numeric OTP dobara generate bhi ho sakta hai.

---

## 10. Inspect Redis Using CLI

Docker container ke andar Redis CLI open karo:

```bash
docker exec -it redis-learning redis-cli
```

### Check OTP Value

```bash
GET otp:9999999999
```

### Check Remaining TTL

```bash
TTL otp:9999999999
```

### Check Whether Key Exists

```bash
EXISTS otp:9999999999
```

### Find OTP Keys

```bash
SCAN 0 MATCH otp:* COUNT 100
```

Agar returned cursor 0 nahi hai, toh next SCAN
command mein returned cursor use karo.

Large production databases mein KEYS ki jagah
SCAN prefer karna chahiye, kyunki KEYS Redis ko
long time tak block kar sakta hai.

### Delete OTP Manually

```bash
DEL otp:9999999999
```

### Exit Redis CLI

```bash
exit
```

---

## 11. Storing Metadata in Redis

Abhi hum Redis mein sirf OTP store kar rahe hain.

```text
Key   : otp:9999999999
Value : 456789
```

Lekin real-world application mein OTP ke saath
additional information bhi maintain karni padti hai.

For example:

- OTP verification attempts
- Maximum allowed attempts
- OTP creation timestamp
- OTP expiration timestamp
- Verification purpose

### Storing a JavaScript Object

```javascript
const otpData = {
    otp: "456789",
    attempts: 0,
    maxAttempts: 5,
    createdAt: Date.now(),
    expiresAt: Date.now() + 30000,
    purpose: "login"
};
```

Redis SET directly JavaScript object ko structured
JSON object ki tarah store nahi karta.

Humein object ko JSON string mein convert karna hoga.

```javascript
await redis.set(
    otpKey(phone),
    JSON.stringify(otpData),
    "EX",
    30
);
```

Redis mein stored value ek JSON string hogi.

### Fetching the Object

```javascript
const data = await redis.get(otpKey(phone));

if (!data) {
    console.log("OTP expired");
} else {
    const otpData = JSON.parse(data);

    console.log(otpData.attempts);
    console.log(otpData.maxAttempts);
}
```

### JSON.stringify vs JSON.parse

| Method | Purpose |
|--------|---------|
| JSON.stringify() | JavaScript object to JSON string |
| JSON.parse() | JSON string to JavaScript object |

### Alternative: Redis Hashes

Redis native Hash data structure bhi support karta hai.

```javascript
await redis.hset(otpKey(phone), {
    otp: "456789",
    attempts: 0,
    maxAttempts: 5
});

await redis.expire(otpKey(phone), 30);
```

Fetch complete hash:

```javascript
const data = await redis.hgetall(otpKey(phone));
```

Fetch individual field:

```javascript
const attempts = await redis.hget(
    otpKey(phone),
    "attempts"
);
```

Hash mein individual fields update karna convenient
hota hai.

Production mein hash creation aur expiration setting
ko atomic transaction ya suitable script mein group
karna chahiye.

---

## 12. Important TTL Behavior While Updating Data

Ye Redis ka ek important concept hai.

Assume humne OTP store kiya:

```javascript
await redis.set("otp:user123", "456789", "EX", 30);
```

10 seconds baad remaining TTL approximately 20 seconds hai.

Ab agar hum following command execute karte hain:

```javascript
await redis.set("otp:user123", "987654");
```

Normal SET command existing TTL remove kar dega.

```javascript
await redis.ttl("otp:user123");

// -1
```

Ab key automatically expire nahi hogi.

Ye OTP system mein serious logical bug ho sakta hai.

### Solution: KEEPTTL

Agar existing expiration preserve karni hai:

```javascript
await redis.set(
    "otp:user123",
    "987654",
    "KEEPTTL"
);
```

Ab existing TTL preserve rahegi, provided key
already exists and has an expiration.

Metadata update karte waqt ye concept important hai.

However, KEEPTTL alone concurrent updates ko safe
nahi banata. Production mein atomic operations
aur key existence checks bhi required hain.

---

## 13. Production Best Practices

Current project Redis aur TTL samajhne ke liye hai.

Actual production OTP system mein following
improvements required hain.

### 13.1 Cryptographically Secure OTP Generation

Math.random() security-sensitive operations ke
liye suitable nahi hai.

Node.js ka built-in crypto module use karo.

```javascript
import { randomInt } from "node:crypto";

const otp = randomInt(
    100000,
    1000000
).toString();
```

Upper bound exclusive hota hai.

Generated OTP range:

```text
100000 to 999999
```

### 13.2 Never Return OTP in API Response

Learning project:

```javascript
res.json({
    message: "OTP sent",
    otp
});
```

Production project:

```javascript
res.json({
    message: "OTP sent successfully"
});
```

Actual OTP SMS ya email provider ke through
deliver hona chahiye.

OTP ko logs mein bhi expose nahi karna chahiye.

### 13.3 Avoid Plaintext OTP Storage

Production mein OTP ko plaintext store karne ki
jagah secret-key HMAC jaise approach use kar sakte hain.

Simple unkeyed hashing alone sufficient protection
nahi deti, kyunki six-digit OTP ki possible values
limited hoti hain.

Server-side secret ko Redis se separately secure
rakhna chahiye.

### 13.4 Limit Verification Attempts

User ko unlimited OTP verification attempts
allow nahi karne chahiye.

Example policy:

```text
Maximum attempts: 5
OTP validity: 5 minutes
```

Redis counters ya Hash fields ka use karke
attempts maintain kiye ja sakte hain.

Attempt checking aur updating atomic hona chahiye.

### 13.5 Implement Rate Limiting

User repeatedly OTP generate na kar sake.

Example policy:

```text
Resend cooldown: 60 seconds
Maximum OTP requests: 3 per 10 minutes
```

Redis rate limiting ke liye useful hai kyunki
counters aur expiration dono support karta hai.

Rate limiting account, phone number aur relevant
request context ko consider karke design karni chahiye.

### 13.6 Input Validation

Backend ko validate karna chahiye:

- Phone number available hai ya nahi.
- Phone number ka format valid hai ya nahi.
- OTP exactly six digits ka hai ya nahi.
- Request body expected format mein hai ya nahi.

Production mein phone numbers ko normalize karna
bhi important hai, taaki same phone number ke
multiple key formats create na hon.

### 13.7 Atomic OTP Verification

Current implementation:

```text
GET OTP
Compare OTP
DEL OTP
```

Ye three separate operations hain.

Agar do requests simultaneously same OTP verify
karti hain, toh race condition ho sakti hai.

Production mein verification, attempt handling
aur successful consumption ko atomic operation
banana chahiye.

Redis Lua scripts ya WATCH/MULTI/EXEC transactions
is requirement ko implement karne mein useful hain.

### 13.8 Separate OTP by Purpose

Same phone number ke liye different purposes
ke OTP ho sakte hain.

Example:

```text
otp:login:9999999999
otp:register:9999999999
otp:password-reset:9999999999
```

Isse login OTP ko password reset ke liye
accidentally use karne ka risk kam hota hai.

### 13.9 Error Handling

Redis server unavailable ho sakta hai.

Network connection fail ho sakta hai.

Isliye proper error handling important hai.

```javascript
try {
    await redis.set("example", "value");

    res.json({
        message: "Success"
    });

} catch (error) {

    console.error("Redis operation failed");

    res.status(503).json({
        message: "Service temporarily unavailable"
    });
}
```

OTP verification system ko Redis unavailable
hone par verification bypass nahi karni chahiye.

### 13.10 Redis Security

Production Redis instance ko properly secure karo.

- Public internet par directly expose mat karo.
- Authentication aur ACLs use karo.
- TLS use karo where applicable.
- Connection credentials environment variables mein rakho.
- Sensitive data logs mein expose mat karo.

### 13.11 Redis Memory Management

Redis primarily RAM-based database hai.

Agar available memory exhaust ho jati hai, toh
configured eviction policy ke according keys
TTL expire hone se pehle bhi remove ho sakti hain.

Isliye production mein following monitor karo:

- Memory usage
- Eviction policy
- Redis availability
- Connection errors

TTL validity ki maximum duration define karta hai,
lekin key ki guaranteed availability nahi.

---

## 14. Redis vs MongoDB

Redis MongoDB ka universal replacement nahi hai.

Dono databases different requirements ke liye
use kiye ja sakte hain.

| Feature | Redis | MongoDB |
|---------|-------|---------|
| Primary storage | RAM | Disk with memory caching |
| Data model | Key-value and data structures | Documents |
| Read/write latency | Generally very low | Workload dependent |
| TTL support | Native key expiration | TTL indexes |
| Temporary data | Highly suitable | Supported |
| Persistent data | Supported with configuration | Common primary use |
| Complex document queries | Limited in core Redis | Supported |
| OTP storage | Common choice | Possible |

### Important Clarification

MongoDB bhi TTL indexes support karta hai.

Isliye automatic expiration sirf Redis mein
available feature nahi hai.

Lekin Redis ka key-based expiration model aur
low-latency operations OTP jaise temporary data
ke liye convenient hote hain.

### Real-World Architecture

```mermaid
flowchart TD
    A[Client Application] --> B[Express Backend]
    B --> C[Redis]
    B --> D[MongoDB]
    C --> E[OTP]
    C --> F[Cache]
    C --> G[Rate Limiting]
    C --> H[Temporary Sessions]
    D --> I[User Profiles]
    D --> J[Orders]
    D --> K[Account Information]
    D --> L[Persistent Records]
```

Redis temporary aur frequently accessed data
handle kar sakta hai.

MongoDB permanent application data handle
kar sakta hai.

Is approach se responsibilities separate hoti hain
aur main database par unnecessary load kam hota hai.

---

## 15. Common Mistakes

| Mistake | Problem |
|---------|---------|
| OTP without TTL | OTP indefinitely available reh sakta hai |
| Missing return | Multiple responses send ho sakte hain |
| Not deleting OTP | OTP reuse ho sakta hai |
| Math.random in production | Secure randomness provide nahi karta |
| Returning OTP in response | Verification ka purpose defeat hota hai |
| Unlimited attempts | OTP guessing ka risk badhta hai |
| SET without expiry | Existing TTL remove ho sakti hai |
| Separate GET and DEL | Race condition ho sakti hai |
| No input validation | Invalid data process ho sakta hai |
| Success response before deletion | Deletion failure ke baad bhi success response |

---

## 16. Frequently Asked Questions

### Q1. Redis OTP ke liye kyu use hota hai?

Automatic expiration, fast operations aur main
database par temporary workload kam karne ke liye.

### Q2. Kya MongoDB mein OTP store kar sakte hain?

Yes. MongoDB TTL indexes bhi support karta hai.

Redis is particular use case ke liye generally
convenient hota hai.

### Q3. TTL expire hone par Redis kya return karta hai?

GET command null return karta hai.

TTL command -2 return karta hai.

### Q4. TTL -1 ka kya meaning hai?

Key exist karti hai, lekin uske saath expiration
set nahi hai.

### Q5. Kya Redis mein objects store kar sakte hain?

Yes. JSON.stringify() ke through JSON string
store kar sakte hain ya Redis Hashes use kar
sakte hain.

### Q6. Kya Redis restart hone par OTP delete ho jayega?

Ye Redis persistence configuration par depend
karta hai.

Redis RDB aur AOF persistence support karta hai.

Persistence enabled hone par unexpired data
restart ke baad recover ho sakta hai.

### Q7. Kya Redis sirf cache hai?

No.

Redis ek in-memory data store hai jo caching,
temporary storage, counters, queues, Pub/Sub
aur multiple other use cases support karta hai.

### Q8. Kya return res.json() mandatory hai?

Har jagah nahi.

Jahan response send karne ke baad function
execution stop karni hai, wahan early return
useful hai.

### Q9. OTP resend karne par kya hota hai?

Same Redis key par SET karne se old value
overwrite hoti hai aur EX ke saath TTL reset
ho jati hai.

### Q10. Kya TTL automatically OTP attempts limit karta hai?

No.

TTL sirf expiration manage karta hai.

Attempts aur rate limiting ke liye separate
logic implement karna padta hai.

---

## 17. Practice Tasks

Basic implementation complete karne ke baad
following features independently implement karo.

- [ ] Phone number validation
- [ ] OTP format validation
- [ ] Secure OTP generation using crypto
- [ ] OTP metadata using JSON
- [ ] OTP metadata using Redis Hashes
- [ ] Maximum verification attempts
- [ ] OTP resend cooldown
- [ ] OTP request rate limiting
- [ ] Separate OTP keys for different purposes
- [ ] Proper error handling
- [ ] Atomic OTP verification
- [ ] Frontend OTP countdown timer

---

## 18. Key Takeaways

1. Redis ek primarily in-memory data store hai.

2. TTL kisi key ki expiration duration define karta hai.

3. Redis automatically expired keys ko manage karta hai.

4. OTP temporary data hai, isliye Redis iske liye
   suitable choice hai.

5. Redis main database se temporary workload
   separate karne mein help karta hai.

6. Redis GET missing ya expired key ke liye
   null return karta hai.

7. TTL -1 ka meaning no expiration hai.

8. TTL -2 ka meaning key not found hai.

9. Successful verification ke baad OTP consume
   karna important hai.

10. Redis mein strings ke saath JSON strings aur
    native data structures bhi use kar sakte hain.

11. Normal SET existing TTL remove kar sakta hai.

12. Production OTP system mein security, rate limiting
    aur atomic verification required hain.

---

## 19. Official Documentation

- Redis Documentation:
  https://redis.io/docs/latest/

- Redis SET:
  https://redis.io/docs/latest/commands/set/

- Redis GET:
  https://redis.io/docs/latest/commands/get/

- Redis TTL:
  https://redis.io/docs/latest/commands/ttl/

- Redis EXPIRE:
  https://redis.io/docs/latest/commands/expire/

- Redis Hashes:
  https://redis.io/docs/latest/develop/data-types/hashes/

- ioredis:
  https://github.com/redis/ioredis

- Express.js:
  https://expressjs.com/

- Node.js Crypto:
  https://nodejs.org/api/crypto.html

---

## Final Conclusion

Redis ko OTP verification mein sirf speed ki wajah
se use nahi kiya jata.

Redis ka major advantage temporary data ke complete
lifecycle ko efficiently manage karna hai.

```text
Generate --> Store --> Verify --> Delete
                |
                +--> Automatic Expiration
```

Redis aur main database ek doosre ke competitors
hona zaruri nahi hai.

Ek well-designed backend architecture mein dono
ko unki strengths ke according use kiya ja sakta hai.

> Right Database for the Right Use Case.
