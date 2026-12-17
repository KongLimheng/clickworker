    // Default Demo Accounts
    const defaultUsers = [
      {
        id: 'demo-seeker-sokha',
        role: 'seeker',
        name: 'Sokha Chan',
        phone: '+855 12 345 678 / @sokhachan',
        skill: 'AutoCAD, Civil Engineering, English, Khmer',
        preference: 'Full-time',
        email: 'sokha.chan@clickworker.com.kh',
        password: 'demo123'
      },
      {
        id: 'demo-employer-vetpor',
        role: 'employer',
        company: 'Clickworker Co., Ltd.',
        contactName: 'VET Por',
        contactTitle: 'Co-Founder & Chairman / HR Executive',
        phone: '+855 10 888 999 / @vetpor_cw',
        sector: 'Technical Recruitment & Cloud ATS',
        companySize: '21–100 Employees',
        email: 'vet.por@clickworker.com.kh',
        password: 'demo123'
      }
    ];

    const defaultAts = [
      { id: "C-1", name: "Sokha Chan", role: "Assistant Engineer", stage: "Applied", score: 88, tag: "EN/KH" },
      { id: "C-2", name: "Dara Vann", role: "Auto CAD Designer", stage: "Skill Screened", score: 94, tag: "AutoCAD" },
      { id: "C-3", name: "Lina Lim", role: "Receptionist (CN/KH)", stage: "Interview", score: 91, tag: "Chinese" },
      { id: "C-4", name: "Rithy Meas", role: "Marketing Officer", stage: "Hired", score: 96, tag: "Digital" },
      { id: "C-5", name: "Bopha Keo", role: "Office Assistant", stage: "Applied", score: 84, tag: "Part-time" }
    ];

    const defaultResumes = [
      { id:'R-1', ownerId:'demo-seeker-sokha', ownerName:'Sokha Chan', headline:'Assistant Civil Engineer', category:'Engineering & CAD', workType:'Full-time', salary:'$450 – $600', location:'Phnom Penh', years:2, skills:'AutoCAD, Civil 3D, Site Supervision', languages:'Khmer, English', summary:'Civil engineering graduate with two years of site and drawing experience on residential projects.', background:'B.Eng Civil Engineering, ITC • Site Assistant, 2 yrs', phone:'+855 12 345 678', email:'sokha.chan@clickworker.com.kh', published:true, status:'Available' },
      { id:'R-2', ownerId:'demo-seeker-sokha', ownerName:'Sokha Chan', headline:'Freelance CAD Drafter', category:'Engineering & CAD', workType:'Freelance', salary:'$8 – $12 / hour', location:'Remote', years:2, skills:'AutoCAD, Floor Plans, Shop Drawings', languages:'Khmer, English', summary:'Project-based drafting for architects and contractors. Fast turnaround on 2D drawings.', background:'Freelance drafting for 6 local firms', phone:'+855 12 345 678', email:'sokha.chan@clickworker.com.kh', published:true, status:'Available' },
      { id:'R-3', ownerId:'seed-dara', ownerName:'Dara Vann', headline:'Digital Marketing Officer', category:'Marketing & Sales', workType:'Full-time', salary:'$350 – $500', location:'Phnom Penh', years:3, skills:'Facebook Ads, Content, Canva, Telegram Communities', languages:'Khmer, English', summary:'Runs paid and organic campaigns for retail brands and grows community channels.', background:'BBA Marketing, Norton • Marketing Executive, 3 yrs', phone:'+855 96 111 222', email:'dara.vann@example.com', published:true, status:'Available' },
      { id:'R-4', ownerId:'seed-lina', ownerName:'Lina Lim', headline:'Receptionist (Chinese / Khmer)', category:'Admin & Hospitality', workType:'Part-time', salary:'$250 – $320', location:'Phnom Penh', years:1, skills:'Front Desk, Scheduling, MS Office', languages:'Khmer, Chinese, English', summary:'Bilingual front-desk professional comfortable with guests and visitors from China.', background:'Diploma in Hospitality • Hotel front desk, 1 yr', phone:'+855 77 333 444', email:'lina.lim@example.com', published:true, status:'Available' }
    ];

    Object.assign(defaultResumes[0], {
      highlights: 'Supported drawings and site reports on 6 residential projects\nCut drawing revision time by ~20% with a standard CAD template',
      experience: [{ title: 'Site Assistant', company: 'ABC Construction Co., Ltd.', period: 'Jan 2022 – Present', location: 'Phnom Penh, Cambodia', duties: 'Prepare daily site reports and progress photos\nUpdate AutoCAD drawings after site changes\nCoordinate with foremen and suppliers', wins: 'Delivered 6 residential projects on schedule\nStandardized the drawing template used by the site team' }],
      education: [{ degree: 'Bachelor of Civil Engineering', institution: 'Institute of Technology of Cambodia (ITC)', year: '2016 – 2021' }],
      certs: [{ program: 'AutoCAD Professional Course', issuer: 'Cambodia Training Center', year: '2022' }],
      tools: 'AutoCAD, Civil 3D, MS Excel', availability: 'Available immediately', telegram: '@sokha_chan', background: ''
    });
    [2, 5, 9, 14].forEach((d, i) => { defaultResumes[i].updatedAt = Date.now() - d * 864e5; defaultResumes[i].createdAt = Date.now() - (d + 20) * 864e5; });

    const defaultChat = {
      threads: [{ id: 'T-R-1-demo-employer-vetpor', resumeId: 'R-1', resumeHeadline: 'Assistant Civil Engineer', seekerId: 'demo-seeker-sokha', seekerName: 'Sokha Chan', employerId: 'demo-employer-vetpor', company: 'Clickworker Co., Ltd.', contactName: 'VET Por', lastRead: { seeker: 0, employer: Date.now() } }],
      messages: [{ id: 'M-seed-1', threadId: 'T-R-1-demo-employer-vetpor', from: 'employer', text: 'Hi Sokha, we reviewed your resume and would like to talk about an engineering role. Are you available for a short call this week?', ts: Date.now() - 3600000 }]
    };

