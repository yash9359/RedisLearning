# Redis Learning

I started with a question about caching a menu price. If the price changes in the database, how do I keep customers from seeing the old one? These eight lessons follow that question from storing a single value to managing expiring data, background jobs, and live notifications.

The examples use **Node.js**, **Express**, and **ioredis**. Each lesson links to my detailed notes in a mix of Hindi and English.

## Learning summary and notes

| Lesson | What I learned | Resources |
| --- | --- | --- |
| 01 · Redis basics | A cache hit saves a database read. On a miss, the app can fetch and cache the value. When the original changes, the cached copy can go stale. | [Notes](1.Introduction%20OF%20Redis/notes.md) |
| 02 · Local setup | I used Docker Compose to run Redis and MongoDB, then checked connectivity through Express. Redis answers `PING` with `PONG`. | [Notes](2.Setup%20OF%20Redis/notes.md) · [Code](2.Setup%20OF%20Redis/src/index.js) |
| 03 · Site banner | I stored a shared message under `app:banner` and used `SET`, `GET`, `EXISTS`, and `DEL` to manage it through an API. | [Notes](3.Site%20Banner%20APis%20with%20Redis/notes.md) · [Code](3.Site%20Banner%20APis%20with%20Redis/src/index.js) |
| 04 · OTP verification | I set a 30-second expiry with `EX 30`, checked the remaining time with `TTL`, and deleted the code after successful verification. | [Notes](4.OTP%20verification%20with%20Redis/notes.md) · [Code](4.OTP%20verification%20with%20Redis/src/index.js) |
| 05 · User profiles | A JSON string lets me read and replace a whole profile. A Redis hash lets me update individual fields with `HSET` and fetch them all with `HGETALL`. | [Notes](5.User%20Profile%20in%20Redis%20Json%20Vs%20Hash/notes.md) · [Code](5.User%20Profile%20in%20Redis%20Json%20Vs%20Hash/src/index.js) |
| 06 · Email queue | Pushing jobs onto one end of a list with `LPUSH` and removing them from the other with `RPOP` processes the oldest job first. | [Notes](6.Email%20queue%20with%20redis%20lists/notes.md) · [Code](6.Email%20queue%20with%20redis%20lists/src/index.js) |
| 07 · BullMQ | I separated the API that adds welcome-email jobs from the worker that processes them. Failed jobs get up to three attempts with exponential backoff. | [Notes](7.BullMQ%20Queue%20infrastructure/notes.md) · [Code](7.BullMQ%20Queue%20infrastructure/src/) |
| 08 · Pub/Sub | I published JSON notifications to the `notification` channel. Each connected subscriber receives the message, and subscribers that join later miss it. | [Notes](8.Build%20a%20pub%20sub%20with%20Redis/redis-pub-sub-complete-notes.md) · [Code](8.Build%20a%20pub%20sub%20with%20Redis/src/) |

## Quick revision

- **How long should a value live?** A banner can stay until someone changes it. An OTP should expire automatically. `TTL` returns seconds remaining, `-1` for a key without expiry, and `-2` for a missing key.
- **What happens if a worker crashes?** In the list example, `RPOP` removes the job before processing finishes. A crash can lose that job. BullMQ tracks job state and supports retries.
- **Who needs the message?** Queue a welcome email for a worker to process. Use Pub/Sub to broadcast a live update when missing it while offline is acceptable.

## Run an example

Install Node.js with npm and Docker with Compose. From the repository root, start Redis using the [Compose file](docker-compose.yml) and check for `PONG`.

```powershell
docker compose up -d redis
docker compose exec redis redis-cli ping
```

Each project has its own dependencies. For example, start the banner API in the same terminal.

```powershell
Set-Location "3.Site Banner APis with Redis"
npm install
npm run dev
```

In a second PowerShell terminal, save a message and read it back.

```powershell
$url = "http://localhost:3000/banner"
Invoke-RestMethod -Method Post -Uri $url -ContentType "application/json" -Body '{"message":"Learning Redis"}'
Invoke-RestMethod -Uri $url
```

The second request should return `Learning Redis` in the `message` field. Try deleting the banner and checking whether the key still exists.

```powershell
Invoke-RestMethod -Method Delete -Uri $url
Invoke-RestMethod -Uri "$url/exists"
```

### Running the other lessons

All APIs use port **3000**. Stop the current API with Ctrl+C before switching lessons. Run `npm install` once in each lesson folder and start any extra process in a separate terminal in that same folder.

| Lesson | Start the API | Extra process or setup |
| --- | --- | --- |
| 02–06 | `npm run dev` | For lesson 02, `GET /redis` works with Redis alone. For `GET /mongo`, start MongoDB with `docker compose up -d mongo` and set `MONGO_URL` with the Compose credentials and `authSource=admin` before starting the API. |
| 07 | `npm run dev` | Run `node src/worker.js` to process jobs from `POST /welcome-email`. The worker simulates sending email. |
| 08 | `npm run api` | Run `npm run subscriber` before calling `POST /notify`. Check the response's `receiver` field for the live subscriber count. |

**Profile experiment tip:** Use different user IDs for the JSON and hash routes in lesson 05. Both routes build the same key for a given ID, so a hash operation on an existing string will return `WRONGTYPE`.

When finished, stop the Node.js processes and run `docker compose down` from the repository root. The local data directories persist between runs.
