import express from "express";
import session from "express-session";
import { Low } from "lowdb";
import { JSONFile } from "lowdb/node";
import bcrypt from "bcrypt";
import ytSearch from "yt-search";
import dotenv from "dotenv";
import cors from "cors";

dotenv.config();
const app = express();

app.use(express.json());
app.use(express.static("public"));
app.use(cors());
app.use(session({ secret: process.env.SESSION_SECRET||"secret", resave:false, saveUninitialized:false }));

const adapter = new JSONFile("data.json");
const db = new Low(adapter);
await db.read();
db.data ||= { users: [], saved: [] };
await db.write();

async function saveDB(){ await db.write(); }

app.get("/api/search", async (req,res)=>{
  if(!req.session.user) return res.status(401).json({error:"Login first"});
  const q = req.query.q;
  if(!q) return res.status(400).json({error:"Missing query"});
  try{
    const result = await ytSearch(q+" tutorial course lecture");
    const videos = result.videos.filter(v=>v.duration.seconds>600).map(v=>({
      title:v.title,url:v.url,author:v.author.name,views:Number(v.views)||0,likes:Number(v.likes)||0,description:v.description,thumbnail:v.thumbnail
    })).sort((a,b)=>b.views-a.views);
    res.json(videos);
  }catch(e){res.status(500).json({error:"Search failed"});}
});

app.post("/api/signup/start",async (req,res)=>{
  const {name,email,password}=req.body;
  if(!name||!email||!password) return res.status(400).json({error:"Missing fields"});
  await db.read();
  if(db.data.users.find(u=>u.email===email)) return res.status(400).json({error:"Email exists"});
  const hashed = await bcrypt.hash(password,10);
  db.data.users.push({name,email,password:hashed});
  await saveDB();
  req.session.user={name,email};
  res.json({ok:true});
});

app.post("/api/login",async (req,res)=>{
  const {email,password}=req.body;
  await db.read();
  const user=db.data.users.find(u=>u.email===email);
  if(!user) return res.status(400).json({error:"User not found"});
  const valid = await bcrypt.compare(password,user.password);
  if(!valid) return res.status(400).json({error:"Invalid password"});
  req.session.user={name:user.name,email:user.email};
  res.json({ok:true});
});

app.post("/api/save",async (req,res)=>{
  const user=req.session.user;
  if(!user) return res.status(401).json({error:"Not logged in"});
  const {course}=req.body;
  if(!course) return res.status(400).json({error:"No course"});
  db.data.saved.push({email:user.email,course});
  await saveDB();
  res.json({ok:true});
});

app.get("/api/saved",async(req,res)=>{
  const user=req.session.user;
  if(!user) return res.status(401).json({error:"Not logged in"});
  await db.read();
  const saved = db.data.saved.filter(s=>s.email===user.email);
  res.json(saved.map(s=>s.course));
});

app.get("/api/me",(req,res)=>res.json({user:req.session.user||null}));

// Admin users
app.get("/api/users",(req,res)=>{
  const user=req.session.user;
  if(!user || user.email!=="hayeebasil@gmail.com") return res.status(403).json({error:"Forbidden"});
  res.json(db.data.users);
});

const port = process.env.PORT||3000;
app.listen(port,()=>console.log(`Server running at http://localhost:${port}`));
// Mark course completed
app.post("/api/complete", async (req, res)=>{
  const user = req.session.user;
  if(!user) return res.status(401).json({error:"Not logged in"});
  const { course } = req.body;
  if(!course) return res.status(400).json({error:"No course data"});

  db.data.completed ||= [];
  db.data.completed.push({ email: user.email, course });
  await saveDB();
  res.json({ok:true});
});

// Get completed courses
app.get("/api/completed", async (req,res)=>{
  const user = req.session.user;
  if(!user) return res.status(401).json({error:"Not logged in"});
  await db.read();
  const completed = (db.data.completed||[]).filter(c=>c.email===user.email);
  res.json(completed.map(c=>c.course));
});
// Remove saved course
app.post("/api/removeSaved", async (req,res)=>{
  const user = req.session.user;
  if(!user) return res.status(401).json({error:"Not logged in"});
  const { course } = req.body;
  if(!course) return res.status(400).json({error:"No course data"});

  db.data.saved = db.data.saved.filter(s => !(s.email===user.email && s.course.url===course.url));
  await saveDB();
  res.json({ok:true});
});
