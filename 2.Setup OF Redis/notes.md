# Day 2 | Docker aur Redis, pehli command se pehli API tak

Socho tum ek quiz app bana rahe ho. Asha ka score 10 hai. Tum chahte ho ki computer naam dekhte hi score bata de. Redis mein tum `quiz:asha:score` naam ki **key** banaoge aur uski **value** hogi `10`. Docker ki madad se Redis tumhare laptop par chalega.

Is lesson ke end tak tum khud score badha paoge aur browser se check kar paoge ki Node.js ki Redis se baat ho rahi hai.

- [Part 1 mein Docker seekho](#part-1-docker)
- [Part 2 mein project chalao](#part-2-redis-setup)
- [Error aaye toh yahan dekho](#troubleshooting)

**Kaise padhein?** Pehli baar Part 1 ke sections 1–5 padho, phir Part 2 ka practical karo. Sections 6–8 mein advanced topics hain. Saari shell commands Windows PowerShell ke liye hain. Code blocks mein sirf commands copy karo, expected output ko type mat karna.

## Part 1 Docker

### 1. Docker ki zaroorat kyun padi?

Tumhare laptop par Redis 7 hai. Dost ke laptop par Redis installed hi nahi hai. Dono same project kaise chalayenge? Project mein likh do ki kaunsi Redis image chahiye, kaunsa port use hoga aur files kahan rahengi. Docker Compose ye instructions padh kar setup bana deta hai.

Ek bakery imagine karo.

| Docker ka word | Bakery mein | Computer mein |
|---|---|---|
| Dockerfile | Recipe | Apni image banane ke steps |
| Image | Taiyaar cake ka mould | Program aur uski zaroori files ka ready template |
| Container | Mould se bana ek cake | Image se bana alag environment jisme program chal sakta hai |
| Registry | Mould ki dukaan | Images download aur upload karne ki jagah, jaise Docker Hub |
| Tag | Mould ka label | `redis:7-alpine` mein `7-alpine` Redis 7 ka Alpine Linux wala variant hai |

Ek image se do containers banao toh dono ke processes aur temporary changes alag hote hain. Dono ko same storage se jodoge toh files share ho sakti hain.

```text
Dockerfile -- build --> Image -- run --> Container A
Registry   -- pull ---> Image -- run --> Container B
```

**Andar kya hota hai?** Tum `docker` command dete ho. Docker CLI tumhari request Docker Engine ko bhejta hai. Engine containers chalata hai. Linux containers ek Linux kernel share karte hain. Kernel CPU aur memory jaise resources sambhalta hai. Windows par Docker Desktop Linux containers ke liye WSL 2 jaise backend ka use kar sakta hai.

### 2. Pehla container chalao

Windows par [Docker Desktop](https://docs.docker.com/desktop/setup/install/windows-install/) install karke open karo. Setup agar WSL update ya restart maange toh complete karo. Engine ready hone ke baad PowerShell kholo.

```powershell
docker version
docker compose version
docker run --rm hello-world
```

- `docker version` mein **Client** aur **Server** dono dikhein toh CLI aur Engine ki baat ho rahi hai.
- `docker compose version` batata hai ki Compose available hai.
- Pehli baar image local machine par na mile toh Docker use download karta hai. Iske liye internet chahiye.
- **Hello from Docker!** aaye toh pehla container chal gaya. Program ka kaam poora hua toh woh exit ho gaya. `--rm` ne us container ko hata diya. Image ab bhi `docker image ls` mein mil sakti hai.

### 3. Ek container ko chalao, roko aur wapas chalao

Ye chhota experiment optional hai. Iska naam `day2-practice` hai. Project ka Redis alag rahega.

```powershell
docker pull redis:7-alpine
docker run -d --name day2-practice redis:7-alpine
docker ps
docker exec day2-practice redis-cli PING
```

`-d` ka matlab background mein chalao. `--name` se container ko naam mila. `exec` ne uske andar Redis ka client `redis-cli` chalaya. Client ne poocha **PING** aur server ne bola **PONG**. Yahan Windows par koi port publish karne ki zaroorat nahi padi kyunki client bhi andar tha.

```powershell
docker stop day2-practice
docker ps -a
docker start day2-practice
docker logs --tail 10 day2-practice
```

`ps` running containers dikhata hai. `ps -a` mein stopped wale bhi dikhte hain. **Start** purane container ko chalata hai. **Run** har baar naya container banata hai. Isi liye same naam se dobara run karne par conflict aata hai.

Experiment khatam ho toh sirf apna practice container aur uske anonymous volumes hatao.

```powershell
docker stop day2-practice
docker rm -v day2-practice
```

### 4. Port aur network ka raasta samjho

Laptop ko building aur port ko door number samjho. `localhost` ka matlab hai jis environment se tum request bhej rahe ho, wahi machine.

```text
Browser          Express on Windows       Redis container
 /redis  ------> localhost:3000
                       |
                       +--> localhost:6379 ----> 6379
                       <--------- PONG ------------+
 JSON    <-------------+
```

Docker ki port mapping mein **left = host** (tumhara laptop), **right = container**. Agar mapping `6380:6379` ho toh Windows se `6380` use karoge. Andar Redis ab bhi `6379` par sunega.

| Request kahan se ja rahi hai? | Redis ka address | Kyun? |
|---|---|---|
| Is project ka Node.js Windows par | `redis://localhost:6379` | Docker ne host port publish kiya hai |
| Redis container ke andar se | `127.0.0.1:6379` | Redis usi container mein hai |
| Usi Compose network par doosra container | `redis://redis:6379` | Compose service ka naam `redis` address ka kaam karta hai |

**Khud socho:** Agar app bhi container mein chali gayi toh uska `localhost` kisko point karega? App ke apne container ko. Isliye alag Redis container tak jaane ke liye service name chahiye.

### 5. Compose aur storage

[Project ki docker-compose.yml](../docker-compose.yml) kholo. YAML mein spaces se pata chalta hai kaunsi setting kis service ke andar hai. Neeche usi file ka Redis wala hissa hai. File pehle se hai, dobara banane ki zaroorat nahi hai.

```yaml
services:
  redis:
    image: redis:7-alpine
    container_name: redis-learning
    ports:
      - "6379:6379"
    command: ["redis-server", "--appendonly", "yes"]
    volumes:
      - ./redis-data:/data
```

| Line | Iska kaam |
|---|---|
| `services` | Project ke programs ki list. Yahan `redis` aur `mongo` hain |
| `redis` | Compose service ka naam. Isliye `docker compose exec redis ...` likhte hain |
| `image` | Container kis template se banega |
| `container_name` | Docker mein actual naam. Isliye `docker exec redis-learning ...` bhi chalta hai |
| `ports` | Windows ke 6379 se Redis ke 6379 tak raasta |
| `command` | Redis server ko append-only file (AOF) enabled rakhkar chalao |
| `volumes` | Laptop ka `redis-data` folder container ke `/data` par dikhao |

**Data bachta kaise hai?** Redis kaam karte waqt data RAM mein rakhta hai. AOF ko ek diary samjho. Redis data badalne wali commands usmein likhta hai. Restart par Redis diary padhkar state wapas bana sakta hai. Mount ki wajah se diary container hatne ke baad bhi laptop par rehti hai. Disk par likhne mein delay ho sakta hai, isliye crash mein recent changes kho sakte hain. [Redis persistence guide](https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/)

| Storage | Container remove hone par kya hota hai? |
|---|---|
| Container ki writable layer | Us layer ke changes chale jaate hain |
| Bind mount, jaise `./redis-data:/data` | Files tumhare chosen folder mein bachti hain |
| Named volume, jaise `quizdata:/data` | Docker storage manage karta hai. Volume alag se delete hone tak bachta hai |

Mount ko backup mat samajhna. Agar original folder ki files delete ho gayi toh usi mount se wapas nahi milengi.

> **Local practice ke liye dhyan do.** Repo ki `6379:6379` aur `27017:27017` mappings sabhi host interfaces par publish hoti hain. Redis ke liye yahan password configure nahi kiya gaya. Sirf apne laptop se access chahiye toh respective mappings `"127.0.0.1:6379:6379"` aur `"127.0.0.1:27017:27017"` rakho. Changes apply karne ke liye relevant service par `docker compose up -d` chalao. [Docker port publishing](https://docs.docker.com/engine/network/port-publishing/)

### 6. Advanced practical | Apni Node image kaise banegi?

Abhi project Node.js ko Windows par chalata hai. Ye optional exercise hai. Part 2 ke normal setup ke liye ise skip kar sakte ho.

`2.Setup OF Redis` mein ek file `Dockerfile` naam se banane ka example dekho.

```dockerfile
FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src/ ./src/
USER node
EXPOSE 3000
CMD ["node", "src/index.js"]
```

1. `FROM` se Node wali base image milti hai. `WORKDIR` aage ki commands ka folder set karta hai.
2. Pehle package files copy karke `RUN` se image banate waqt dependencies install hoti hain. Lockfile exact versions record karti hai.
3. Phir source copy hota hai. Sirf JS badalne par Docker purana dependency layer cache se reuse kar sakta hai. Cache ka matlab pehle ki mehnat ka saved result.
4. `USER node` app ko kam permissions wale user se chalata hai. `EXPOSE` port batata hai. Host par publish karne ke liye `ports` ya `-p` chahiye.
5. `CMD` container start hone par app chalata hai.

Isi folder ki `.dockerignore` mein ye entries rakh sakte ho taaki local packages aur secrets build ke liye bheje hi na jaayein.

```text
node_modules
.env
.env.*
.git
```

```powershell
Set-Location 'D:\RedisLearning\2.Setup OF Redis'
docker build -t day2-api:local .
docker image history day2-api:local
```

`-t` naam aur tag deta hai. Last ka dot current folder ko build context banata hai, yaani woh files jo build ko mil sakti hain.

**Multi-stage build kab?** Maan lo TypeScript se JavaScript banani hai. Pehle stage mein compiler ke saath build karo. Doosre stage mein `COPY --from=build /app/dist ./dist` se compiled files lao aur runtime dependencies rakho. Compiler final image se bahar reh jaata hai. Hamare plain JS mein compilation step hi nahi hai.

### 7. Advanced practical | App aur Redis ek network mein

Section 6 ka Dockerfile banaya hai toh ye optional example samjho. Existing Compose file mein `services` ke andar `redis` ke same level par `api` add kar sakte ho. Existing `redis` ki baaki settings rakhte hue uske andar `healthcheck` jodo. Duplicate `services` ya `redis` block mat banana.

```yaml
services:
  redis:
    # Yahan section 5 ki existing settings bhi rahengi
    healthcheck:
      test: ["CMD", "redis-cli", "PING"]
      interval: 5s
      timeout: 3s
      retries: 5
  api:
    build: "./2.Setup OF Redis"
    environment:
      REDIS_URL: redis://redis:6379
    ports:
      - "127.0.0.1:3000:3000"
    depends_on:
      redis:
        condition: service_healthy
```

Container running hone aur Redis ke reply dene mein thoda gap ho sakta hai. Health check har 5 seconds mein PING chalata hai. Ek try ko 3 seconds milte hain. Lagataar 5 failures par status unhealthy ho sakta hai. Compose API start karne se pehle Redis ke healthy hone ka wait karega.

Windows wali app chal rahi ho toh pehle uske terminal mein `Ctrl+C` dabao taaki port 3000 free ho. Ye commands sirf optional changes ke baad chalengi.

```powershell
Set-Location 'D:\RedisLearning'
docker compose config --quiet
docker compose up -d --build api
docker compose ps
Invoke-RestMethod http://localhost:3000/redis
docker compose stop api
```

### 8. Advanced debugging | Problem kahan hai?

Project root se ye checks tab karo jab Part 2 mein Redis start ho chuka ho.

| Sawaal | Command | Kya dekhein |
|---|---|---|
| YAML valid hai? | `docker compose config --quiet` | Success par aam taur par koi output nahi |
| Service chal rahi hai? | `docker compose ps -a` | Up ya Exited |
| Last messages kya hain? | `docker compose logs --tail 20 redis` | Startup errors ya ready message |
| Kaunsa port mila? | `docker compose port redis 6379` | Host address aur port |
| CPU aur RAM kitni lag rahi hai? | `docker stats --no-stream redis-learning` | Ek baar ka usage |
| AOF on hai? | `docker compose exec redis redis-cli CONFIG GET appendonly` | `yes` |

Logs live dekhne ke liye `docker compose logs -f redis` chalao. `Ctrl+C` se logs dekhna band hoga. Background Redis chalta rahega.

---

## Part 2 Redis setup

Ab repo ka original setup use karenge. Docker mein Redis aur Windows par Node.js chalega. **MongoDB start karna optional hai** kyunki `/redis` route MongoDB ko call nahi karta.

```text
D:\RedisLearning
|-- docker-compose.yml       Docker ko services ki settings yahan milti hain
|-- redis-data/              Redis ki disk files
|-- mongo-data/              MongoDB ki disk files
`-- 2.Setup OF Redis/
    |-- package.json         Libraries aur dev command
    |-- package-lock.json    npm ke locked versions
    |-- src/index.js         Express server aur routes
    `-- notes.md             Tum abhi yahan ho
```

### Step 1. PowerShell mein Redis start karo

Docker Desktop running hona chahiye. Agar repo kisi aur drive par hai toh apna path use karo.

```powershell
Set-Location 'D:\RedisLearning'
docker compose config --services
docker compose up -d redis
docker compose ps
docker compose exec redis redis-cli PING
```

Pehli command ke baad tum root folder mein ho. Config mein `mongo` aur `redis` dikh sakte hain. `up -d redis` sirf Redis service maangta hai. Pehli baar Docker image download kar sakta hai. Last command ka expected jawab **PONG** hai.

### Step 2. Redis se seedhi baat karo

```powershell
docker compose exec redis redis-cli
```

Ab prompt `127.0.0.1:6379>` jaisa hoga. Neeche wali commands **isi prompt mein ek-ek karke** chalao.

```redis
SET quiz:asha:score 10
GET quiz:asha:score
INCR quiz:asha:score
GET quiz:asha:score
```

| Command | Jawab | Kya hua? |
|---|---|---|
| `SET` | `OK` | Score 10 likha. Usi key par dobara SET purani value badal dega |
| Pehla `GET` | `"10"` | Stored value padhi |
| `INCR` | `(integer) 11` | Redis ne ek hi operation mein 1 joda |
| Doosra `GET` | `"11"` | Naya score mila |

Colon se key ko padhna easy hota hai. Redis ke liye `quiz:asha:score` ek hi poora naam hai. GET ke quotes isliye dikhte hain kyunki value string hai. INCR integer ke roop mein likhi string par kaam karta hai.

**Timer wala challenge.** Asha ko ek hint sirf 15 seconds ke liye dikhana hai.

```redis
SET quiz:asha:hint "Delhi" EX 15
TTL quiz:asha:hint
GET quiz:asha:hint
```

`EX 15` key ko 15 seconds ki life deta hai. `TTL` batata hai kitne seconds bache hain. Ab 15 seconds wait karo aur ye chalao.

```redis
GET quiz:asha:hint
TTL quiz:asha:hint
TTL quiz:asha:score
EXIT
```

Hint ka GET ab `(nil)` dega. TTL mein `-2` ka matlab key missing hai. Score ka TTL `-1` hai kyunki key hai aur expiry set nahi hai. `EXIT` tumhe PowerShell mein wapas laata hai.

### Step 3. Node.js app chalao

[Node.js LTS](https://nodejs.org/) aur npm chahiye. PowerShell mein ye chalao.

```powershell
Set-Location 'D:\RedisLearning\2.Setup OF Redis'
node --version
npm --version
npm ci
npm run dev
```

`npm ci` lockfile ke hisaab se packages fresh install karta hai aur existing `node_modules` ko replace karta hai. Pehle se dependencies installed hain toh seedha `npm run dev` chala sakte ho. [package.json](./package.json) mein `dev` ka matlab `node src/index.js` hai.

```text
Server is running on port 3000
```

Ye message Express ke start hone ka signal hai. Redis connection ka test agle step mein hoga. Is terminal ko khula rakho.

### Step 4. Browser se test karo

[http://localhost:3000/redis](http://localhost:3000/redis) kholo. Ya doosri PowerShell window mein ye chalao.

```powershell
(Invoke-WebRequest -UseBasicParsing 'http://localhost:3000/redis').Content
```

Expected HTTP status **200** aur body

```json
{"redis":"PONG"}
```

**Asha ka score kyun nahi dikha?** Is route mein sirf `ping()` likha hai. Score padhne ke liye Step 2 mein GET use kiya tha. Dono alag commands hain.

### Step 5. Apna code line by line samjho

[src/index.js](./src/index.js) ka Redis se related hissa neeche hai. MongoDB wala hissa alag rakha hai. File mein kuch paste karne ki zaroorat nahi hai.

```js
import express from "express"
import Redis from "ioredis"

const app = express();

const redis = new Redis(process.env.REDIS_URL || "redis://localhost:6379");

app.get("/redis",async(req,res)=>{
    const reply  =  await redis.ping();
    res.status(200).json({redis:reply});
})

app.listen(3000,()=>{
    console.log(`Server is running on port 3000`);
})
```

| Code | Easy meaning |
|---|---|
| `import express` | Browser ki HTTP requests handle karne wali library lao |
| `import Redis` | Redis server se baat karne wala JavaScript client lao |
| `express()` | App banao jisme routes register honge |
| `new Redis(...)` | Client banao. ioredis connection start karta hai. Har request par wahi client reuse hota hai |
| `process.env.REDIS_URL` | App start karne wale environment se address padho |
| `\|\|` | Agar left side missing ya empty hai toh default URL lo |
| `app.get("/redis", ...)` | Browser se GET /redis aaye toh ye function chalao |
| `req` aur `res` | Aayi hui request aur jawab bhejne ka object |
| `async` aur `await` | Redis ke reply tak is function ka agla step rukta hai. Node doosra kaam kar sakta hai |
| `redis.ping()` | Wahi PING jo CLI mein kiya tha. Reply `"PONG"` hota hai |
| `res.status(200).json(...)` | Successful reply ko JSON mein browser tak bhejo |
| `app.listen(3000)` | Express ko port 3000 par requests sunne do |

**URL ko tod kar dekho.** `redis://` protocol hai, `localhost` host hai aur `6379` Redis ka port hai. Browser HTTP bolta hai, isliye browser mein Express ka port 3000 kholte hain.

### Step 6. Agar address badalna ho

Default setup mein ye step skip kar sakte ho. Agar `localhost` se connection fail ho aur Redis IPv4 par available ho toh app ke terminal mein `Ctrl+C` ke baad ye try karo.

```powershell
$env:REDIS_URL = 'redis://127.0.0.1:6379'
npm run dev
```

Ye variable isi PowerShell session aur isse start hone wale programs ko milega. Default par lautne ke liye app rok kar `Remove-Item Env:REDIS_URL` chalao aur app restart karo.

`dotenv` dependency installed hai, lekin current code mein dotenv load nahi hota. Sirf `.env` bana kar `npm run dev` chalane se us file ki values automatically nahi aayengi.

**MongoDB ka kya?** `/mongo` alag route hai. Compose mein Mongo credentials configured hain. Default URL mein credentials nahi hain, isliye authenticated operations ke liye sahi `MONGO_URL` chahiye. Redis practical ke liye `/mongo` ki zaroorat nahi hai.

### Step 7. Kya restart ke baad score bachega?

Sirf apne local practice setup mein ye experiment karo. Pehle Node server ko `Ctrl+C` se rok do. Restart ke dauraan Redis kuch der unavailable rahega.

```powershell
Set-Location 'D:\RedisLearning'
docker compose exec redis redis-cli GET quiz:asha:score
docker compose restart redis
docker compose exec redis redis-cli PING
docker compose exec redis redis-cli GET quiz:asha:score
```

Agar Redis abhi ready ho raha hai toh kuch seconds baad PING repeat karo. Step 2 ke baad score dono baar **11** milna chahiye. Expired hint wapas nahi aayega. Ye restart ka test hai. Restart mein wahi container rehta hai.

Practice score hatana ho toh sirf apni key par `docker compose exec redis redis-cli DEL quiz:asha:score` chalao.

### Kaam khatam aur agle din ki shuruaat

| Kaam | Command |
|---|---|
| Node server rokna | App wale terminal mein `Ctrl+C` |
| Sirf Redis rokna | Root mein `docker compose stop redis` |
| Agle din Redis chalana | Root mein `docker compose up -d redis` |
| App chalana | Setup folder mein `npm run dev` |
| Poora Compose project hatana | `docker compose down` dono services ke containers aur default network hata sakta hai. Bind mount folders bachte hain |

## Troubleshooting

| Dikkat | Pehla check | Aage kya karein? |
|---|---|---|
| Docker Server se connect nahi ho raha | `docker version` | Docker Desktop open karke Engine ready hone do |
| `no configuration file provided` | `Get-Location` | `Set-Location 'D:\RedisLearning'` phir Compose command |
| `port is already allocated` | `docker ps` | Dekho port kaun use kar raha hai. Mapping `127.0.0.1:6380:6379` karoge toh Redis service dobara up karo aur Node ka REDIS_URL bhi port 6380 par set karo |
| `redis-cli` command nahi mil rahi | PowerShell mein ho? | `docker compose exec redis redis-cli` se container ka client kholo |
| `npm` ko package.json nahi mila | `Get-Location` | Setup folder mein jao |
| PowerShell mein `npm.ps1` blocked hai | `npm.cmd --version` | `npm.cmd ci` aur `npm.cmd run dev` use karo |
| `EADDRINUSE` port 3000 | Purana Node terminal dekho | Apne pehle se running server ko use karo ya usi terminal mein Ctrl+C dabao |
| `Cannot GET /` | Browser ka path dekho | URL ke end mein `/redis` lagao |
| CLI mein PONG, app mein `ECONNREFUSED` | `Test-NetConnection 127.0.0.1 -Port 6379` | `TcpTestSucceeded` false ho toh port mapping dekho. True ho toh Step 6 ka URL try karo |

### Khud karke dekho

1. Ravi ka score 5 rakho. Bina dobara SET kiye use 7 karo.
2. Port mapping `6390:6379` hai. Windows se kaunsa port use karoge? Same Compose network ke container se kaunsa?
3. Browser mein PONG milne se kya ye bhi prove hota hai ki score disk par save ho gaya?

<details>
<summary>Answers check karo</summary>

1. Redis prompt par `SET quiz:ravi:score 5`, phir `INCRBY quiz:ravi:score 2` aur `GET quiz:ravi:score`. Jawab `"7"`.
2. Windows se `localhost:6390`. Doosre container se `redis:6379`.
3. PONG sirf batata hai ki us waqt app ko Redis se jawab mila. Data padhne ke liye GET aur persistence samajhne ke liye Step 7 ka experiment karo.

</details>
