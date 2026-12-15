    // ---- Generated sample data: 1,482 job postings and 982 applicants across all sectors ----
    // Built on every load from a fixed seed (same data each time). Never written to browser storage.
    const GEN_JOB_TARGET = 1482, GEN_TALENT_TARGET = 982;
    (function buildSampleData() {
      let seed = 20261214;
      const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      const pick = a => a[Math.floor(rnd() * a.length)];
      const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
      const R = (x, step = 10) => Math.round(x / step) * step;

      // sector: [titles, skills, base monthly salary USD]
      const P = {
        "Engineering & CAD": [["Civil Engineer","Site Engineer","AutoCAD Drafter","Mechanical Engineer","Electrical Engineer","Quantity Surveyor","Structural Designer"],["AutoCAD","Civil 3D","Revit","Site Supervision","BOQ","MS Project"],550],
        "Marketing & Sales": [["Marketing Officer","Sales Executive","Digital Marketing Specialist","Brand Coordinator","Sales Supervisor","Social Media Officer","Key Account Manager"],["Facebook Ads","Content Writing","Canva","CRM","Negotiation","Market Research"],450],
        "Admin & Hospitality": [["Administrative Assistant","Receptionist","Office Manager","Executive Secretary","Front Desk Officer","Admin Officer","Document Controller"],["MS Office","Scheduling","Filing","Front Desk","Correspondence","Data Entry"],330],
        "Sports & Lifestyle": [["Fitness Trainer","Yoga Instructor","Sports Coach","Gym Sales Consultant","Swimming Instructor","Wellness Coordinator","Club Manager"],["Personal Training","Coaching","Nutrition Basics","Member Care","First Aid","Group Classes"],380],
        "Garment, Textile & Footwear": [["Garment QC Inspector","Merchandiser","Production Planner","Sewing Line Supervisor","Pattern Maker","Cutting Supervisor","Compliance Officer"],["Quality Control","Merchandising","Line Balancing","Pattern Making","AQL","Buyer Audits"],400],
        "Manufacturing & Production": [["Production Supervisor","Machine Operator","Maintenance Technician","Quality Control Officer","Plant Manager","Warehouse Supervisor","Lean Coordinator"],["Lean 5S","Machine Maintenance","QC","Production Planning","Safety","ERP"],420],
        "Agriculture & Agro-Industry": [["Agronomist","Farm Manager","Plantation Supervisor","Agricultural Technician","Livestock Officer","Irrigation Technician","Agro Sales Officer"],["Crop Management","Irrigation","Fertilizer Planning","Farm Records","Pest Control","Team Supervision"],400],
        "Construction & Real Estate": [["Project Manager","Site Foreman","Real Estate Agent","Interior Designer","Property Manager","Architect","Safety Officer"],["Project Planning","Site Safety","AutoCAD","Property Sales","BOQ","Contracts"],600],
        "Banking, Finance & Microfinance": [["Credit Officer","Loan Officer","Bank Teller","Relationship Manager","Branch Operations Officer","Risk Analyst","Collections Officer"],["Credit Analysis","KYC","Customer Service","Loan Appraisal","Excel","Risk Review"],520],
        "Accounting & Audit": [["Accountant","Senior Accountant","Auditor","Finance Manager","Tax Officer","Accounts Payable Officer","Cost Accountant"],["QuickBooks","IFRS","Tax Filing","Excel","Audit","Budgeting"],520],
        "Information Technology & Software": [["Software Developer","Web Developer","IT Support Officer","Data Analyst","System Administrator","QA Tester","UI/UX Designer"],["JavaScript","Python","SQL","React","Networking","Git"],800],
        "Human Resources & Recruitment": [["HR Officer","Recruitment Officer","HR Manager","Payroll Officer","Talent Acquisition Specialist","Training Coordinator","HR Admin Assistant"],["Recruitment","Payroll","NSSF","Labor Law","Onboarding","HRIS"],550],
        "Logistics, Transport & Supply Chain": [["Logistics Coordinator","Supply Chain Planner","Fleet Supervisor","Warehouse Officer","Customs Clearance Officer","Dispatcher","Procurement Officer"],["Inventory","Route Planning","Customs Docs","WMS","Procurement","Excel"],450],
        "Import, Export & Trading": [["Import Export Officer","Trading Executive","Shipping Coordinator","Sourcing Officer","Documentation Officer","Sales Coordinator","Trade Manager"],["Incoterms","Shipping Docs","Sourcing","Negotiation","Customs","Excel"],450],
        "Retail, FMCG & Supermarket": [["Store Manager","Cashier","Merchandiser","Sales Promoter","Supermarket Supervisor","Category Executive","Inventory Clerk"],["POS","Merchandising","Inventory","Customer Service","Planogram","Team Leading"],320],
        "Hotel, Tourism & Travel": [["Hotel Receptionist","Tour Guide","Housekeeping Supervisor","Reservation Officer","Travel Consultant","Guest Relations Officer","Front Office Manager"],["Guest Service","Reservations","English","Chinese","Tour Planning","Property System"],360],
        "Food & Beverage": [["Chef de Partie","Restaurant Supervisor","Barista","Kitchen Helper","F&B Manager","Waiter","Pastry Cook"],["Food Safety","Menu Planning","Barista Skills","Service","Inventory","Cost Control"],340],
        "Education & Training": [["English Teacher","Khmer Teacher","Training Officer","Academic Coordinator","Kindergarten Teacher","Math Teacher","School Admin Officer"],["Lesson Planning","Classroom Management","TEFL","Curriculum","Public Speaking","Assessment"],420],
        "Healthcare, Pharmacy & Medical": [["Nurse","Pharmacist","Pharmacy Assistant","Medical Representative","Lab Technician","Clinic Coordinator","Midwife"],["Patient Care","Pharmacy Dispensing","Lab Tests","First Aid","Medical Records","Sales Detailing"],500],
        "Legal & Compliance": [["Legal Officer","Compliance Officer","Legal Assistant","Contract Specialist","Paralegal","Corporate Counsel","Regulatory Affairs Officer"],["Contract Drafting","Compliance","Labor Law","Company Registration","Legal Research","Negotiation"],650],
        "NGO, Development & Government": [["Program Officer","Project Coordinator","Field Officer","Monitoring & Evaluation Officer","Grants Officer","Community Mobilizer","Admin & Finance Officer"],["Project Cycle","M&E","Reporting","Community Work","Proposal Writing","Excel"],600],
        "Design, Media & Creative": [["Graphic Designer","Video Editor","Content Creator","Photographer","Motion Designer","Art Director","Copywriter"],["Photoshop","Illustrator","Premiere Pro","Canva","Storytelling","Photography"],480],
        "Telecom & Digital Services": [["Network Technician","Customer Care Agent","Digital Services Officer","Telecom Sales Officer","NOC Engineer","Fiber Technician","Product Officer"],["Networking","Fiber Splicing","Customer Support","CRM","Troubleshooting","Sales"],450],
        "Automotive & Machinery": [["Auto Mechanic","Service Advisor","Spare Parts Officer","Heavy Machinery Operator","Workshop Supervisor","Auto Electrician","Car Sales Consultant"],["Engine Repair","Diagnostics","Parts Inventory","Service Advisory","Welding","Hydraulics"],420],
        "Energy, Oil & Utilities": [["Petrol Station Manager","Electrical Technician","Solar Technician","Utility Engineer","Fuel Sales Officer","HSE Officer","Energy Analyst"],["HSE","Electrical Works","Solar PV","Fuel Handling","Maintenance","Reporting"],550],
        "Insurance": [["Insurance Agent","Claims Officer","Underwriter","Sales Manager","Customer Service Officer","Agency Developer","Actuarial Assistant"],["Claims","Underwriting","Sales","Customer Care","Policy Admin","Excel"],480],
        "Security & Facility Services": [["Security Supervisor","Security Guard","Facility Officer","Cleaning Supervisor","CCTV Operator","Building Technician","Safety Officer"],["Patrol","CCTV","Access Control","Emergency Response","Facility Checks","Reporting"],300],
        "Customer Service & Call Center": [["Call Center Agent","Customer Service Representative","Team Leader","Quality Analyst","Chat Support Agent","Customer Care Supervisor","Telesales Agent"],["Phone Support","CRM","Chat Support","English","Complaint Handling","Typing"],320],
        "Other": [["General Assistant","Operations Officer","Driver","Office Helper","Field Assistant","Coordinator","Supervisor"],["Teamwork","Communication","MS Office","Time Management","Driving","Reporting"],300]
      };
      const sectors = SECTORS.filter(s => P[s]);
      const cities = ["Phnom Penh","Phnom Penh","Phnom Penh","Siem Reap","Sihanoukville","Battambang","Kampong Cham","Kandal","Takeo","Kampot","Poipet","Kampong Speu","Svay Rieng","Preah Sihanouk"];
      const coPre = ["Angkor","Mekong","Bayon","Khmer","Lotus","Royal","Golden","Apsara","Sala","Tonle","Kampuchea","Sovann","Rithy","Chenla","Phnom","Borei","Sokha","Delta","Pacific","Metro"];
      const coSuf = ["Group","Holdings","Co., Ltd.","Trading","Industries","Solutions","Enterprise","Logistics","Services","Partners"];
      const first = ["Sokha","Dara","Lina","Rithy","Bopha","Vannak","Sreyneang","Chanthou","Pisey","Kosal","Sophea","Vibol","Channary","Rattana","Sambath","Kunthea","Sovann","Malis","Narith","Chenda","Piseth","Sreymom","Veasna","Makara","Samnang","Thida","Visal","Chantha","Davin","Srey Pich","Kimheng","Sothea","Ratha","Leakhena","Phalla","Nika","Bunthoeun","Sreylak","Rotha","Monirak"];
      const last = ["Chan","Vann","Lim","Meas","Keo","Sok","Kong","Heng","Chea","Ly","Sao","Phan","Nhem","Touch","Pich","Sam","Hout","Ouk","Yim","Khun","Mao","Seng","Eng","Tan","Pov","Nget","Prak","Hun"];
      const langsets = ["Khmer, English","Khmer, English","Khmer, English, Chinese","Khmer, English, Thai","Khmer, English, Korean","Khmer, English, Japanese","Khmer, Vietnamese, English","Khmer"];
      const jobTypes = ["Full-time","Full-time","Full-time","Full-time","Part-time","Freelance"];
      const sched = ["Mon – Fri (8:00 AM – 5:00 PM)","Mon – Sat (7:30 AM – 4:30 PM)","8:00 AM – 5:30 PM (Mon – Half day Sat)","Shift work (rotating, 8 hours)","Flexible hours","Mon – Fri (9:00 AM – 6:00 PM)"];
      const benefitsPool = ["Yearly Bonus","Seniority Payment","All Public Holidays","NSSF Registered","Health Insurance","Meal Allowance","Transport Allowance","Professional Training Provided","Career Advancement","Performance Bonus","Paid Annual Leave","Free Lunch","Phone Allowance","Accommodation Support"];
      const levels = ["", "", "", "Senior ", "Junior ", "Assistant ", "Lead "];

      // ---- Job postings ----
      const now = Date.now();
      const jobs = [];
      const jobCount = GEN_JOB_TARGET - defaultJobs.length;   // original demo jobs + generated = 1,482
      for (let i = 0; i < jobCount; i++) {
        const sec = sectors[i % sectors.length], [titles, skills, base] = P[sec];
        const type = pick(jobTypes), lv = pick(levels);
        const title = lv + pick(titles);
        const mult = lv === "Senior " || lv === "Lead " ? 1.5 : lv === "Junior " || lv === "Assistant " ? 0.8 : 1;
        let lo = R(base * mult * (0.85 + rnd() * 0.5)), hi = R(lo * (1.2 + rnd() * 0.3));
        if (type === "Part-time") { lo = R(lo * 0.5); hi = R(hi * 0.55); }
        const company = `${pick(coPre)} ${pick(["Garment","Agro","Food","Retail","Tech","Construction","Medical","Logistics","Trading","Hospitality"])} ${pick(coSuf)}`;
        const posts = int(1, 6);
        const need = [pick(skills), pick(skills), pick(skills)].filter((x, k, a) => a.indexOf(x) === k).join(", ");
        const bn = int(3, 4), ben = []; while (ben.length < bn) { const b = pick(benefitsPool); if (!ben.includes(b)) ben.push(b); }
        const posted = now - int(0, 24) * DAY_MS - int(0, 23) * 36e5;
        jobs.push({
          id: 100001 + i, title, company, category: sec, type,
          salary: `$${lo.toLocaleString("en-US")} – $${hi.toLocaleString("en-US")}`,
          location: pick(cities), posts: `${posts} ${posts === 1 ? "Post" : "Posts"}`, schedule: pick(sched),
          description: `${company} is hiring a ${title} to join its ${sec} team. Key skills: ${need}. ${int(1, 5)}+ year(s) of related experience is preferred; fresh graduates with strong motivation are welcome to apply.`,
          benefits: ben, postedAt: posted, expiresAt: posted + JOB_LIFE_DAYS * DAY_MS, published: true, gen: true
        });
      }

      // ---- Applicant photos: illustrated avatars (no real people), generated as small SVGs ----
      const skinTones = ["#f1c9a5","#e0ac82","#c68a5e","#a86f45","#8d5a36"];
      const hairTones = ["#1b1b1f","#2b1d14","#3a2616","#111827"];
      const bgPairs = [["#dbeafe","#93c5fd"],["#fee2e2","#fca5a5"],["#d1fae5","#6ee7b7"],["#ede9fe","#c4b5fd"],["#fef3c7","#fcd34d"],["#cffafe","#67e8f9"],["#fce7f3","#f9a8d4"],["#e0e7ff","#a5b4fc"]];
      const tops = ["#1e3a8a","#9f1239","#065f46","#4c1d95","#92400e","#155e75","#374151","#0f172a"];
      function avatarSvg(female) {
        const skin = pick(skinTones), hair = pick(hairTones), [b1, b2] = pick(bgPairs), top = pick(tops);
        const hairShape = female
          ? `<path d="M30 58 C28 30 44 20 60 20 C76 20 92 30 90 58 C90 78 86 92 82 100 L72 100 L72 60 L48 60 L48 100 L38 100 C34 92 30 78 30 58Z" fill="${hair}"/>`
          : `<path d="M34 54 C32 30 46 22 60 22 C74 22 88 30 86 54 C80 44 70 40 60 40 C50 40 40 44 34 54Z" fill="${hair}"/>`;
        const collar = rnd() < 0.5 ? `<path d="M50 100 L60 112 L70 100Z" fill="#fff"/>` : "";
        return "data:image/svg+xml;utf8," + encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${b1}"/><stop offset="1" stop-color="${b2}"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/>${female ? hairShape : ""}<path d="M14 120 C16 98 34 90 60 90 C86 90 104 98 106 120Z" fill="${top}"/>${collar}<rect x="52" y="76" width="16" height="18" rx="6" fill="${skin}"/><ellipse cx="60" cy="56" rx="21" ry="25" fill="${skin}"/>${female ? "" : hairShape}<circle cx="52" cy="58" r="2.2" fill="#1f2937"/><circle cx="68" cy="58" r="2.2" fill="#1f2937"/><path d="M53 70 Q60 75 67 70" stroke="#7c2d12" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`);
      }

      // ---- Applicants ----
      const femaleNames = new Set(["Lina","Bopha","Sreyneang","Chanthou","Pisey","Sophea","Channary","Kunthea","Malis","Chenda","Sreymom","Thida","Chantha","Srey Pich","Sothea","Leakhena","Phalla","Nika","Sreylak"]);
      const people = [];
      const talentCount = GEN_TALENT_TARGET - defaultResumes.length;   // original demo resumes + generated = 982
      for (let i = 0; i < talentCount; i++) {
        const sec = sectors[(i * 7 + 3) % sectors.length], [titles, skills, base] = P[sec];
        const fn = pick(first), name = `${fn} ${pick(last)}`;
        const yrs = int(0, 12), wt = pick(["Full-time","Full-time","Full-time","Part-time","Freelance"]);
        const head = pick(titles);
        let lo = R(base * (0.7 + yrs * 0.07) * (0.9 + rnd() * 0.3)), hi = R(lo * 1.3);
        if (wt === "Part-time") { lo = R(lo * 0.5); hi = R(hi * 0.55); }
        const sk = []; while (sk.length < 4) { const k = pick(skills); if (!sk.includes(k)) sk.push(k); }
        const phone = `+855 ${pick(["12","17","77","85","96","98","10","15"])} ${int(100, 999)} ${int(100, 999)}`;
        const slug = name.toLowerCase().replace(/[^a-z]+/g, ".");
        const t = now - int(1, 60) * DAY_MS;
        people.push({
          id: `R-G${i + 1}`, ownerId: `gen-seeker-${i + 1}`, ownerName: name, headline: head, category: sec, workType: wt,
          salary: wt === "Freelance" ? `$${int(5, 15)} – $${int(16, 30)} / hour` : `$${lo.toLocaleString("en-US")} – $${hi.toLocaleString("en-US")}`,
          location: pick(cities), years: yrs, skills: sk.join(", "), languages: pick(langsets),
          summary: `${yrs === 0 ? "Fresh graduate" : yrs + "+ years of experience"} as ${head.toLowerCase()} in ${sec}. Skilled in ${sk.slice(0, 3).join(", ")} and ready to contribute from day one.`,
          background: yrs === 0 ? "Bachelor degree • Internship experience" : `Bachelor degree • ${yrs} yrs in ${sec}`,
          phone, email: `${slug}${i + 1}@example.com`, published: true, approval: "approved", status: "Available",
          photo: avatarSvg(femaleNames.has(fn)), updatedAt: t, createdAt: t - int(5, 40) * DAY_MS, gen: true
        });
      }

      // The 4 original demo resumes stay first; every resume without a photo gets one too
      jobsData = jobsData.filter(j => !j.gen).concat(jobs);
      resumes = resumes.filter(r => !r.gen).concat(people);
      resumes.forEach(r => { if (!r.photo) { r.photo = avatarSvg(femaleNames.has(String(r.applicantName || r.ownerName || '').split(' ')[0])); r.gen_photo = true; } });
    })();
    let activeThreadId = null;

    let activeCategory = 'ALL';
    let showSavedOnly = false;
    let selectedJobForModal = null;
    let jobNav = { list: [], idx: 0 };   // similar jobs the Easy Apply window can step through

