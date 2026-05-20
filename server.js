require('dotenv').config();
const dns = require('dns');

// Fixes Atlas querySrv ECONNREFUSED on some environments by setting reliable DNS servers
try {
    dns.setServers(['8.8.8.8', '8.8.4.4']);
    console.log('DNS resolvers configured to Google DNS (8.8.8.8, 8.8.4.4) for reliable Atlas lookup');
} catch (e) {
    console.warn('Unable to set custom DNS servers, continuing with system defaults:', e.message);
}
dns.setDefaultResultOrder('ipv4first');

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const Profile = require('./models/Profile');
const User = require('./models/User');
const Internship = require('./models/Internship');

const app = express();
const PORT = process.env.PORT || 8000;

// Middleware
app.use(cors());
app.use(express.json());

// Serve static files from the current directory
app.use(express.static(path.join(__dirname)));

// --- LOCAL JSON FILE DATABASE FALLBACK ---
const JSON_DB_FILES = {
    users: path.join(__dirname, 'db_users.json'),
    profiles: path.join(__dirname, 'db_profiles.json'),
    internships: path.join(__dirname, 'db_internships.json')
};

// Ensure database files exist
Object.keys(JSON_DB_FILES).forEach(key => {
    const filePath = JSON_DB_FILES[key];
    if (!fs.existsSync(filePath)) {
        fs.writeFileSync(filePath, JSON.stringify([], null, 2), 'utf8');
        console.log(`Created local fallback DB file: ${path.basename(filePath)}`);
    }
});

const readJSON = (fileKey) => {
    try {
        const data = fs.readFileSync(JSON_DB_FILES[fileKey], 'utf8');
        return JSON.parse(data);
    } catch (e) {
        console.error(`Error reading ${fileKey} JSON file:`, e.message);
        return [];
    }
};

const writeJSON = (fileKey, data) => {
    try {
        fs.writeFileSync(JSON_DB_FILES[fileKey], JSON.stringify(data, null, 2), 'utf8');
    } catch (e) {
        console.error(`Error writing ${fileKey} JSON file:`, e.message);
    }
};

// Check if MongoDB is connected
const useMongo = () => mongoose.connection.readyState === 1;

// --- PASSWORD HASHING UTILS ---
const SALT = 'internship_match_secret_salt_91823'; // Static salt for development ease
function hashPassword(password) {
    return crypto.pbkdf2Sync(password, SALT, 1000, 64, 'sha512').toString('hex');
}

function verifyPassword(inputPassword, storedPassword) {
    // Check if input hashes to the stored value
    if (hashPassword(inputPassword) === storedPassword) {
        return true;
    }
    // Backward compatibility with plain text passwords
    return inputPassword === storedPassword;
}

// MongoDB Connection
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/internship_match';

mongoose.connect(MONGODB_URI)
  .then(() => {
      console.log('Connected successfully to MongoDB Atlas!');
  })
  .catch(err => {
      console.error('Could not connect to MongoDB Atlas database. Reason:', err.message);
      console.log('------------------------------------------------------------------------');
      console.log('⚡ NOTICE: The backend will seamlessly run using local JSON database fallback.');
      console.log('⚡ Any registrations, logins, postings, and profiles will persist locally.');
      console.log('------------------------------------------------------------------------');
  });

// --- API ROUTES ---

// Registration
app.post('/api/auth/register', async (req, res) => {
    try {
        const { email, password, role, companyName } = req.body;
        if (!email || !password || !role) {
            return res.status(400).json({ message: 'Email, password and role are required' });
        }
        
        const normalizedEmail = email.toLowerCase().trim();
        const hashedPassword = hashPassword(password);

        if (useMongo()) {
            const existingUser = await User.findOne({ email: normalizedEmail });
            if (existingUser) {
                return res.status(400).json({ message: 'User already exists' });
            }
            const user = new User({ email: normalizedEmail, password: hashedPassword, role, companyName });
            await user.save();
            return res.status(201).json({ 
                message: 'User created successfully', 
                user: { email: user.email, role: user.role, companyName: user.companyName } 
            });
        } else {
            const users = readJSON('users');
            const existingUser = users.find(u => u.email.toLowerCase() === normalizedEmail);
            if (existingUser) {
                return res.status(400).json({ message: 'User already exists' });
            }
            const newUser = {
                email: normalizedEmail,
                password: hashedPassword,
                role,
                companyName: role === 'company' ? companyName : undefined,
                createdAt: new Date().toISOString()
            };
            users.push(newUser);
            writeJSON('users', users);
            return res.status(201).json({ 
                message: 'User registered successfully (Local DB)', 
                user: { email: newUser.email, role: newUser.role, companyName: newUser.companyName } 
            });
        }
    } catch (error) {
        res.status(500).json({ message: 'Error registering user', error: error.message });
    }
});

// Login
app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ message: 'Email and password are required' });
        }

        const normalizedEmail = email.toLowerCase().trim();

        if (useMongo()) {
            const user = await User.findOne({ email: normalizedEmail });
            if (!user || !verifyPassword(password, user.password)) {
                return res.status(401).json({ message: 'Invalid credentials' });
            }
            return res.status(200).json({ 
                message: 'Login successful', 
                user: { email: user.email, role: user.role, companyName: user.companyName } 
            });
        } else {
            const users = readJSON('users');
            const user = users.find(u => u.email.toLowerCase() === normalizedEmail);
            if (!user || !verifyPassword(password, user.password)) {
                return res.status(401).json({ message: 'Invalid credentials' });
            }
            return res.status(200).json({ 
                message: 'Login successful (Local DB)', 
                user: { email: user.email, role: user.role, companyName: user.companyName } 
            });
        }
    } catch (error) {
        res.status(500).json({ message: 'Error logging in', error: error.message });
    }
});

// Post Internship
app.post('/api/internships', async (req, res) => {
    try {
        if (useMongo()) {
            const internship = new Internship(req.body);
            const savedInternship = await internship.save();
            res.status(201).json({ message: 'Internship posted successfully', internship: savedInternship });
        } else {
            const internships = readJSON('internships');
            const newInternship = {
                _id: 'local_internship_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
                ...req.body,
                createdAt: new Date().toISOString()
            };
            internships.push(newInternship);
            writeJSON('internships', internships);
            res.status(201).json({ message: 'Internship posted successfully (Local DB)', internship: newInternship });
        }
    } catch (error) {
        res.status(400).json({ message: 'Failed to post internship', error: error.message });
    }
});

// Fetch Internships
app.get('/api/internships', async (req, res) => {
    try {
        const domain = req.query.domain;
        if (useMongo()) {
            let query = {};
            if (domain && domain !== 'Any domain' && domain !== 'any') {
                query.domain = domain;
            }
            const internships = await Internship.find(query).sort({ createdAt: -1 });
            res.status(200).json(internships);
        } else {
            let internships = readJSON('internships');
            if (domain && domain !== 'Any domain' && domain !== 'any') {
                const domainMapping = {
                    'any': 'Any domain',
                    'sw': 'Software Development',
                    'ds': 'Data Science / AI',
                    'pm': 'Product Management',
                    'ui': 'UI/UX Design',
                    'cs': 'Cybersecurity',
                    'cloud': 'Cloud & DevOps',
                    'research': 'Research',
                    'hw': 'Hardware / Embedded',
                    'fintech': 'Finance Technology',
                    'game': 'Game Development'
                };
                const mappedDomain = domainMapping[domain] || domain;
                internships = internships.filter(item => 
                    item.domain.toLowerCase() === mappedDomain.toLowerCase() ||
                    item.domain.toLowerCase() === domain.toLowerCase()
                );
            }
            // Sort by createdAt descending
            internships.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            res.status(200).json(internships);
        }
    } catch (error) {
        res.status(500).json({ message: 'Failed to fetch internships', error: error.message });
    }
});

// Fetch Company Postings
app.get('/api/internships/company', async (req, res) => {
    try {
        const email = req.query.email;
        if (useMongo()) {
            const internships = await Internship.find({ postedBy: email }).sort({ createdAt: -1 });
            res.status(200).json(internships);
        } else {
            let internships = readJSON('internships');
            internships = internships.filter(item => item.postedBy === email);
            internships.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            res.status(200).json(internships);
        }
    } catch (error) {
        res.status(500).json({ message: 'Failed to fetch company internships', error: error.message });
    }
});

// Save Profile
app.post('/api/profiles', async (req, res) => {
    try {
        if (useMongo()) {
            const profile = new Profile(req.body);
            const savedProfile = await profile.save();
            res.status(201).json({ message: 'Profile saved successfully', profile: savedProfile });
        } else {
            const profiles = readJSON('profiles');
            const newProfile = {
                _id: 'local_profile_' + Date.now(),
                ...req.body,
                createdAt: new Date().toISOString()
            };
            
            // Upsert profile based on student email
            const index = profiles.findIndex(p => p.email.toLowerCase() === req.body.email.toLowerCase());
            if (index !== -1) {
                profiles[index] = newProfile;
            } else {
                profiles.push(newProfile);
            }
            writeJSON('profiles', profiles);
            res.status(201).json({ message: 'Profile saved successfully (Local DB)', profile: newProfile });
        }
    } catch (error) {
        console.error('Error saving profile:', error);
        res.status(400).json({ message: 'Failed to save profile', error: error.message });
    }
});

// Get all profiles
app.get('/api/profiles', async (req, res) => {
    try {
        if (useMongo()) {
            const profiles = await Profile.find({}).sort({ createdAt: -1 });
            res.status(200).json(profiles);
        } else {
            const profiles = readJSON('profiles');
            profiles.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            res.status(200).json(profiles);
        }
    } catch (error) {
        console.error('Error fetching profiles:', error);
        res.status(500).json({ message: 'Failed to fetch profiles', error: error.message });
    }
});

// Fallback to serve index.html for any other route
app.use((req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});

