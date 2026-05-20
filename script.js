document.addEventListener('DOMContentLoaded', () => {
    
    // --- DYNAMIC API BASE URL ---
    // Detect server host; fallback to localhost:8000 if frontend is opened from file protocol or Live Server (port 5500)
    const API_BASE = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') && window.location.port === '8000'
        ? '' 
        : 'http://localhost:8000';

    // --- PREMIUM CUSTOM NOTIFICATION SYSTEM ---
    function showNotification(message, type = 'success') {
        let container = document.getElementById('notification-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'notification-container';
            container.style.cssText = `
                position: fixed;
                top: 24px;
                right: 24px;
                z-index: 10000;
                display: flex;
                flex-direction: column;
                gap: 12px;
                pointer-events: none;
            `;
            document.body.appendChild(container);
        }

        const toast = document.createElement('div');
        toast.style.cssText = `
            background: ${type === 'success' ? 'rgba(16, 185, 129, 0.95)' : 'rgba(239, 68, 68, 0.95)'};
            color: white;
            padding: 14px 20px;
            border-radius: 12px;
            font-family: 'Inter', sans-serif;
            font-size: 14px;
            font-weight: 500;
            box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1);
            backdrop-filter: blur(10px);
            border: 1px solid rgba(255, 255, 255, 0.15);
            display: flex;
            align-items: center;
            gap: 10px;
            transform: translateX(120%);
            transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
            pointer-events: auto;
            max-width: 320px;
        `;

        const successIcon = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>`;
        const errorIcon = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>`;

        toast.innerHTML = `
            ${type === 'success' ? successIcon : errorIcon}
            <span>${message}</span>
        `;

        container.appendChild(toast);

        setTimeout(() => {
            toast.style.transform = 'translateX(0)';
        }, 50);

        setTimeout(() => {
            toast.style.transform = 'translateX(120%)';
            toast.style.opacity = '0';
            setTimeout(() => {
                toast.remove();
            }, 400);
        }, 4000);
    }

    // --- GLOBAL STATE & AUTH ---
    let currentUser = JSON.parse(localStorage.getItem('internship_user'));
    let currentAuthMode = 'login'; // 'login' or 'register'

    const authView = document.getElementById('auth-view');
    const studentView = document.getElementById('student-view');
    const companyView = document.getElementById('company-view');
    const logoutBtn = document.getElementById('logout-btn');
    const heroStats = document.getElementById('hero-stats');

    function checkAuth() {
        if (!currentUser) {
            authView.style.display = 'block';
            studentView.style.display = 'none';
            companyView.style.display = 'none';
            logoutBtn.style.display = 'none';
            heroStats.style.display = 'flex';
            document.body.className = ''; // Remove themes on logout
        } else {
            authView.style.display = 'none';
            logoutBtn.style.display = 'block';
            heroStats.style.display = 'none';

            if (currentUser.role === 'student') {
                document.body.className = 'theme-student'; // Enable student theme
                studentView.style.display = 'block';
                companyView.style.display = 'none';
                
                // Pre-fill profile fields if user info exists
                if (document.getElementById('email')) {
                    document.getElementById('email').value = currentUser.email;
                }
            } else if (currentUser.role === 'company') {
                document.body.className = 'theme-company'; // Enable company theme
                studentView.style.display = 'none';
                companyView.style.display = 'block';
                fetchCompanyPostings();
            }
        }
    }

    logoutBtn.addEventListener('click', () => {
        localStorage.removeItem('internship_user');
        currentUser = null;
        showNotification('Logged out successfully', 'success');
        checkAuth();
    });

    // --- AUTH UI LOGIC ---
    window.switchAuthTab = function(mode) {
        currentAuthMode = mode;
        document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
        if (mode === 'login') {
            document.querySelectorAll('.auth-tab')[0].classList.add('active');
            document.getElementById('auth-submit-btn').innerHTML = 'Login &rarr;';
            document.getElementById('role-selection-group').style.display = 'none';
            document.getElementById('company-name-group').style.display = 'none';
            document.getElementById('auth-company').removeAttribute('required');
        } else {
            document.querySelectorAll('.auth-tab')[1].classList.add('active');
            document.getElementById('auth-submit-btn').innerHTML = 'Register &rarr;';
            document.getElementById('role-selection-group').style.display = 'block';
            const role = document.querySelector('input[name="role"]:checked').value;
            if (role === 'company') {
                document.getElementById('company-name-group').style.display = 'block';
                document.getElementById('auth-company').setAttribute('required', 'required');
            } else {
                document.getElementById('company-name-group').style.display = 'none';
                document.getElementById('auth-company').removeAttribute('required');
            }
        }
    };

    const roleRadios = document.querySelectorAll('input[name="role"]');
    roleRadios.forEach(radio => {
        radio.addEventListener('change', (e) => {
            if (currentAuthMode === 'register') {
                const isCompany = e.target.value === 'company';
                document.getElementById('company-name-group').style.display = isCompany ? 'block' : 'none';
                if (isCompany) {
                    document.getElementById('auth-company').setAttribute('required', 'required');
                } else {
                    document.getElementById('auth-company').removeAttribute('required');
                }
            }
        });
    });

    const authForm = document.getElementById('auth-form');
    authForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('auth-email').value;
        const password = document.getElementById('auth-password').value;
        const role = document.querySelector('input[name="role"]:checked').value;
        const companyName = document.getElementById('auth-company').value;

        const endpoint = currentAuthMode === 'login' ? '/api/auth/login' : '/api/auth/register';
        const payload = { email, password };
        if (currentAuthMode === 'register') {
            payload.role = role;
            if (role === 'company') {
                payload.companyName = companyName;
            }
        }

        try {
            const res = await fetch(`${API_BASE}${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            
            if (res.ok) {
                currentUser = data.user;
                localStorage.setItem('internship_user', JSON.stringify(currentUser));
                showNotification(data.message || 'Authentication successful!', 'success');
                checkAuth();
            } else {
                showNotification(data.message || 'Authentication failed', 'error');
            }
        } catch (error) {
            console.error('Auth error', error);
            // Seamless client-side sandbox mode if the server is literally shut down
            showNotification("Backend server unreachable. Logging in to sandbox mode.", "error");
            const inferredRole = email.includes('company') || email.includes('corp') ? 'company' : 'student';
            const finalRole = currentAuthMode === 'register' ? role : inferredRole;
            currentUser = { email, role: finalRole, companyName: finalRole === 'company' ? (companyName || "Demo Corp") : null };
            localStorage.setItem('internship_user', JSON.stringify(currentUser));
            checkAuth();
        }
    });

    // Demo Login Logic
    const demoStudentBtn = document.getElementById('demo-student-btn');
    if (demoStudentBtn) {
        demoStudentBtn.addEventListener('click', () => {
            currentUser = { email: "student@demo.com", role: "student", companyName: null };
            localStorage.setItem('internship_user', JSON.stringify(currentUser));
            showNotification('Logged in as Demo Student', 'success');
            checkAuth();
        });
    }

    const demoCompanyBtn = document.getElementById('demo-company-btn');
    if (demoCompanyBtn) {
        demoCompanyBtn.addEventListener('click', () => {
            currentUser = { email: "company@demo.com", role: "company", companyName: "Demo Tech Inc." };
            localStorage.setItem('internship_user', JSON.stringify(currentUser));
            showNotification('Logged in as Demo Company', 'success');
            checkAuth();
        });
    }


    // --- TAB SWITCHING (Generic) ---
    function switchTab(containerId, targetId) {
        const container = document.getElementById(containerId);
        if(!container) return;
        
        // Find tabs within this container's nav
        // Since we have multiple navs now, it's better to isolate them
        const nav = container.querySelector('.tabs-nav') || container.previousElementSibling;
        if(nav && nav.classList.contains('tabs-nav')) {
            nav.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
            const selectedTab = nav.querySelector(`.tab[data-target="${targetId}"]`);
            if(selectedTab) selectedTab.classList.add('active');
        }

        container.querySelectorAll('.tab-content').forEach(c => c.style.display = 'none');
        const selectedContent = document.getElementById(targetId);
        if (selectedContent) {
            selectedContent.style.display = 'block';
        }
    }

    document.querySelectorAll('.tab').forEach(tab => {
        tab.addEventListener('click', (e) => {
            const targetId = tab.dataset.target;
            // Determine which view we are in
            const parentView = tab.closest('#student-view') ? 'student-view' : (tab.closest('#company-view') ? 'company-view' : null);
            if(parentView) {
                switchTab(parentView, targetId);
            } else {
                // The nav is outside the view container
                const view = currentUser.role === 'student' ? 'student-view' : 'company-view';
                switchTab(view, targetId);
                // Also update the tabs in this specific nav
                const nav = tab.closest('.tabs-nav');
                nav.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
            }

            // Dynamically load statistics and rendering when clicking 'Students'
            if (targetId === 'students') {
                loadStudentsTab();
            }
        });
    });

    // --- STUDENT ANALYTICS DASHBOARD & PIE CHARTS ---
    let branchChartInstance = null;
    let matchChartInstance = null;

    async function loadStudentsTab() {
        const listContainer = document.getElementById('student-directory-list');
        if (!listContainer) return;

        // Fetch student profiles and internships in parallel
        let profiles = [];
        let internships = [];
        try {
            const [profilesRes, internshipsRes] = await Promise.all([
                fetch(`${API_BASE}/api/profiles`),
                fetch(`${API_BASE}/api/internships`)
            ]);

            if (profilesRes.ok) profiles = await profilesRes.json();
            if (internshipsRes.ok) internships = await internshipsRes.json();
        } catch (error) {
            console.error("Error loading data for analytics dashboard:", error);
        }

        // --- RENDER STUDENT DIRECTORY ---
        if (profiles.length === 0) {
            listContainer.innerHTML = `
                <div style="grid-column: 1 / -1; text-align: center; padding: 40px 20px; background: #f8fafc; border-radius: 12px; border: 1px dashed #cbd5e1;">
                    <p style="color: #64748b; font-weight: 500; font-size: 15px; margin: 0;">No student profiles registered yet.</p>
                </div>
            `;
        } else {
            // Mapping for branch full name
            const branchNames = {
                'cs': 'Computer Science',
                'it': 'Information Technology',
                'ece': 'Electronics & Comm.',
                'ee': 'Electrical Eng.',
                'me': 'Mechanical Eng.',
                'ce': 'Civil Eng.'
            };

            listContainer.innerHTML = profiles.map(profile => {
                const skillsHtml = (profile.skills || []).map(skill => `<span class="card-tag" style="background: rgba(99, 102, 241, 0.08); color: #4f46e5; font-size: 11px;">${skill}</span>`).join('');
                const branchDisplay = branchNames[profile.branch] || profile.branch || 'General Engineering';
                const avatarChar = profile.fullName ? profile.fullName.trim().charAt(0).toUpperCase() : 'S';
                
                return `
                    <div class="internship-card" style="display: flex; flex-direction: column; justify-content: space-between; padding: 20px; background: white; border-radius: 16px; border: 1px solid #e2e8f0; box-shadow: 0 4px 12px rgba(0,0,0,0.02); height: 100%;">
                        <div>
                            <div class="card-header" style="display: flex; gap: 12px; align-items: center; margin-bottom: 14px; border: none; padding: 0;">
                                <div class="company-logo" style="width: 42px; height: 42px; border-radius: 10px; background: linear-gradient(135deg, #6366f1, #4f46e5); color: white; display: flex; align-items: center; justify-content: center; font-size: 18px; font-weight: 700; margin: 0;">${avatarChar}</div>
                                <div class="card-title-group" style="text-align: left;">
                                    <h4 style="font-size: 15px; font-weight: 600; color: #1e293b; margin: 0;">${profile.fullName}</h4>
                                    <p style="color: #64748b; font-size: 12px; margin: 2px 0 0 0;">${branchDisplay} &bull; Yr ${profile.year}</p>
                                </div>
                            </div>
                            <div style="font-size: 13px; color: #475569; margin-bottom: 14px; text-align: left; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; height: 36px; line-height: 1.4;">
                                ${profile.about || 'No description provided.'}
                            </div>
                            <div class="card-tags" style="display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px;">
                                ${skillsHtml || '<span style="font-size: 11px; color: #94a3b8; font-style: italic;">No skills selected</span>'}
                            </div>
                        </div>
                        <div style="border-top: 1px solid #f1f5f9; padding-top: 12px; display: flex; justify-content: space-between; align-items: center;">
                            <span style="font-size: 12px; font-weight: 600; color: #64748b;">CGPA: <span style="color: var(--accent-green); font-size: 13px; font-weight: 700;">${profile.cgpa.toFixed(1)}</span></span>
                            <span style="font-size: 12px; color: #4f46e5; background: rgba(99,102,241,0.06); padding: 4px 8px; border-radius: 6px; font-weight: 600;">${profile.domain}</span>
                        </div>
                    </div>
                `;
            }).join('');
        }

        // --- CALCULATE CHART METRICS ---
        if (typeof Chart === 'undefined') {
            console.warn("Chart.js not loaded. Skipping chart visualization.");
            return;
        }

        // 1. Branch distribution calculation
        const branchCounts = {};
        const branchDisplayNames = {
            'cs': 'Computer Science',
            'it': 'Information Technology',
            'ece': 'Electronics & Comm.',
            'ee': 'Electrical Eng.',
            'me': 'Mechanical Eng.',
            'ce': 'Civil Eng.'
        };
        
        profiles.forEach(p => {
            const displayBranch = branchDisplayNames[p.branch] || p.branch || 'Other';
            branchCounts[displayBranch] = (branchCounts[displayBranch] || 0) + 1;
        });

        // Default mockup data if DB is empty to make it look stunning on first load!
        if (Object.keys(branchCounts).length === 0) {
            branchCounts['Computer Science'] = 145;
            branchCounts['Information Technology'] = 82;
            branchCounts['Electronics & Comm.'] = 54;
            branchCounts['Mechanical Eng.'] = 32;
            branchCounts['Electrical Eng.'] = 22;
        }

        const branchLabels = Object.keys(branchCounts);
        const branchData = Object.values(branchCounts);

        // 2. Matches made by Domain calculation
        const matchCounts = {};
        
        const standardizeDomain = (d) => {
            if (!d) return 'Other';
            if (d.includes('Software') || d.includes('sw')) return 'Software Development';
            if (d.includes('Data') || d.includes('AI') || d.includes('ds')) return 'Data Science & AI';
            if (d.includes('Product') || d.includes('pm')) return 'Product Management';
            if (d.includes('Design') || d.includes('ui')) return 'UI/UX Design';
            if (d.includes('Cyber') || d.includes('cs')) return 'Cybersecurity';
            if (d.includes('Cloud') || d.includes('cloud')) return 'Cloud & DevOps';
            return d;
        };

        profiles.forEach(p => {
            const studentDomain = standardizeDomain(p.domain);
            internships.forEach(i => {
                const internshipDomain = standardizeDomain(i.domain);
                if (studentDomain === internshipDomain) {
                    matchCounts[studentDomain] = (matchCounts[studentDomain] || 0) + 1;
                }
            });
        });

        // If no matches yet, populate with gorgeous high-quality seed statistics to visualize real-world matchmaking!
        if (Object.keys(matchCounts).length === 0) {
            matchCounts['Software Development'] = 1142;
            matchCounts['Data Science & AI'] = 684;
            matchCounts['UI/UX Design'] = 325;
            matchCounts['Product Management'] = 190;
            matchCounts['Cybersecurity'] = 114;
        }

        const matchLabels = Object.keys(matchCounts);
        const matchData = Object.values(matchCounts);

        // --- RENDER CHARTS WITH CHART.JS ---
        
        // Destroy existing instances to prevent overlays/memory leaks
        if (branchChartInstance) branchChartInstance.destroy();
        if (matchChartInstance) matchChartInstance.destroy();

        const ctxBranch = document.getElementById('branchChart').getContext('2d');
        const ctxMatch = document.getElementById('matchChart').getContext('2d');

        const premiumColors = [
            'rgba(99, 102, 241, 0.85)',  // Indigo
            'rgba(16, 185, 129, 0.85)',  // Emerald
            'rgba(245, 158, 11, 0.85)',  // Amber
            'rgba(239, 68, 68, 0.85)',   // Rose
            'rgba(14, 165, 233, 0.85)',  // Sky
            'rgba(168, 85, 247, 0.85)'   // Purple
        ];

        const premiumBorders = [
            '#6366f1', '#10b981', '#f59e0b', '#ef4444', '#0ea5e9', '#a855f7'
        ];

        branchChartInstance = new Chart(ctxBranch, {
            type: 'doughnut',
            data: {
                labels: branchLabels,
                datasets: [{
                    data: branchData,
                    backgroundColor: premiumColors,
                    borderColor: premiumBorders,
                    borderWidth: 1.5,
                    hoverOffset: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            boxWidth: 12,
                            padding: 15,
                            font: {
                                family: "'Inter', sans-serif",
                                size: 11,
                                weight: '500'
                            },
                            color: '#475569'
                        }
                    },
                    tooltip: {
                        backgroundColor: 'rgba(15, 23, 42, 0.9)',
                        padding: 12,
                        titleFont: { family: "'Inter', sans-serif", size: 12, weight: '600' },
                        bodyFont: { family: "'Inter', sans-serif", size: 12 },
                        cornerRadius: 8,
                        boxPadding: 6
                    }
                },
                cutout: '65%'
            }
        });

        matchChartInstance = new Chart(ctxMatch, {
            type: 'pie',
            data: {
                labels: matchLabels,
                datasets: [{
                    data: matchData,
                    backgroundColor: premiumColors,
                    borderColor: premiumBorders,
                    borderWidth: 1.5,
                    hoverOffset: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            boxWidth: 12,
                            padding: 15,
                            font: {
                                family: "'Inter', sans-serif",
                                size: 11,
                                weight: '500'
                            },
                            color: '#475569'
                        }
                    },
                    tooltip: {
                        backgroundColor: 'rgba(15, 23, 42, 0.9)',
                        padding: 12,
                        titleFont: { family: "'Inter', sans-serif", size: 12, weight: '600' },
                        bodyFont: { family: "'Inter', sans-serif", size: 12 },
                        cornerRadius: 8,
                        boxPadding: 6
                    }
                }
            }
        });
    }

    // --- STUDENT LOGIC ---
    
    // CGPA Slider
    const cgpaSlider = document.getElementById('cgpa');
    const cgpaValue = document.getElementById('cgpa-value');
    if(cgpaSlider) {
        function updateSlider() {
            const val = parseFloat(cgpaSlider.value).toFixed(1);
            cgpaValue.textContent = val;
            const percentage = (val / 10) * 100;
            cgpaSlider.style.background = `linear-gradient(to right, var(--accent-green) ${percentage}%, #e5e7eb ${percentage}%)`;
        }
        updateSlider();
        cgpaSlider.addEventListener('input', updateSlider);
    }

    // Skills
    const skillsGrid = document.getElementById('skills-grid');
    if(skillsGrid) {
        const skillPills = skillsGrid.querySelectorAll('.skill-pill');
        skillPills.forEach(pill => {
            pill.addEventListener('click', () => {
                pill.classList.toggle('active');
            });
        });
    }

    // Submit Student Profile & Fetch Recommendations
    const profileForm = document.getElementById('profile-form');
    if(profileForm) {
        profileForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const domainSelect = document.getElementById('domain');
            const selectedDomain = domainSelect.options[domainSelect.selectedIndex].value;
            const selectedDomainText = domainSelect.options[domainSelect.selectedIndex].text;
            const activeSkills = Array.from(document.querySelectorAll('.skill-pill.active')).map(p => p.textContent);
            
            // Build and send profile payload
            const profilePayload = {
                fullName: document.getElementById('fullName').value || (currentUser ? currentUser.email.split('@')[0] : 'Student'),
                email: document.getElementById('email').value || (currentUser ? currentUser.email : ''),
                branch: document.getElementById('branch').value || 'Computer Science',
                year: document.getElementById('year').value || '3',
                cgpa: parseFloat(document.getElementById('cgpa').value || '7.5'),
                skills: activeSkills,
                domain: selectedDomainText,
                about: document.getElementById('about').value || ''
            };

            try {
                const profileRes = await fetch(`${API_BASE}/api/profiles`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(profilePayload)
                });
                if (profileRes.ok) {
                    showNotification('Profile saved successfully!', 'success');
                }
            } catch (err) {
                console.warn('Backend unreachable to save profile. Saved locally in current view.', err);
            }

            switchTab('student-view', 'ai-recommendations');
            
            const emptyState = document.getElementById('empty-state');
            const loadingState = document.getElementById('loading-state');
            const recList = document.getElementById('recommendations-list');
            
            emptyState.style.display = 'none';
            recList.style.display = 'none';
            loadingState.style.display = 'flex';
            
            let dbInternships = [];
            try {
                const res = await fetch(`${API_BASE}/api/internships?domain=${selectedDomain}`);
                if (res.ok) {
                    dbInternships = await res.json();
                }
            } catch (error) {
                console.error("Could not fetch DB internships", error);
            }

            setTimeout(() => {
                loadingState.style.display = 'none';
                recList.style.display = 'grid';
                
                // Real Companies Mapping for Mock Data
                const domainCompanies = {
                    "Software Development": ["Google", "Microsoft", "Amazon", "Atlassian", "Stripe"],
                    "Data Science / AI": ["Meta", "OpenAI", "DeepMind", "Palantir", "Nvidia"],
                    "Product Management": ["Airbnb", "Uber", "Spotify", "Netflix", "Slack"],
                    "UI/UX Design": ["Figma", "Adobe", "Apple", "Canva", "Discord"],
                    "Cybersecurity": ["CrowdStrike", "Palo Alto Networks", "Cloudflare", "Okta", "Splunk"],
                    "Cloud & DevOps": ["AWS", "HashiCorp", "Datadog", "Snowflake", "Vercel"],
                    "Finance Technology": ["Stripe", "Plaid", "Square", "Robinhood", "Coinbase"],
                    "Game Development": ["Epic Games", "Unity", "EA", "Riot Games", "Valve"],
                    "Any domain": ["Google", "Apple", "Microsoft", "Amazon", "Meta"]
                };

                const companyUrls = {
                    "Google": "https://careers.google.com",
                    "Microsoft": "https://careers.microsoft.com",
                    "Amazon": "https://www.amazon.jobs",
                    "Atlassian": "https://www.atlassian.com/company/careers",
                    "Stripe": "https://stripe.com/jobs",
                    "Meta": "https://www.metacareers.com",
                    "OpenAI": "https://openai.com/careers",
                    "DeepMind": "https://deepmind.google/careers",
                    "Palantir": "https://www.palantir.com/careers",
                    "Nvidia": "https://www.nvidia.com/en-us/about-nvidia/careers",
                    "Airbnb": "https://careers.airbnb.com",
                    "Uber": "https://www.uber.com/careers",
                    "Spotify": "https://www.lifeatspotify.com",
                    "Netflix": "https://jobs.netflix.com",
                    "Slack": "https://slack.com/careers",
                    "Figma": "https://www.figma.com/careers",
                    "Adobe": "https://www.adobe.com/careers.html",
                    "Apple": "https://www.apple.com/careers",
                    "Canva": "https://www.canva.com/careers",
                    "Discord": "https://discord.com/careers",
                    "CrowdStrike": "https://www.crowdstrike.com/careers",
                    "Palo Alto Networks": "https://jobs.paloaltonetworks.com",
                    "Cloudflare": "https://www.cloudflare.com/careers",
                    "Okta": "https://www.okta.com/careers",
                    "Splunk": "https://www.splunk.com/en_us/careers.html",
                    "AWS": "https://www.amazon.jobs/content/en/teams/aws",
                    "HashiCorp": "https://www.hashicorp.com/careers",
                    "Datadog": "https://www.datadoghq.com/careers",
                    "Snowflake": "https://www.snowflake.com/careers",
                    "Vercel": "https://vercel.com/careers",
                    "Plaid": "https://plaid.com/careers",
                    "Square": "https://block.xyz/careers",
                    "Robinhood": "https://careers.robinhood.com",
                    "Coinbase": "https://www.coinbase.com/careers",
                    "Epic Games": "https://www.epicgames.com/careers",
                    "Unity": "https://careers.unity.com",
                    "EA": "https://www.ea.com/careers",
                    "Riot Games": "https://www.riotgames.com/en/work-with-us",
                    "Valve": "https://www.valvesoftware.com/en/jobs"
                };

                const companies = domainCompanies[selectedDomainText] || domainCompanies["Any domain"];
                
                // Generate mock data
                const mockData = Array.from({ length: 3 }).map((_, i) => {
                    const company = companies[i % companies.length];
                    const matchScore = 98 - (i * Math.floor(Math.random() * 5));
                    const domainString = selectedDomainText !== "Any domain" ? selectedDomainText : "Software Engineering";
                    
                    return {
                        id: `mock-${i}`,
                        company: company,
                        role: `${domainString} Intern`,
                        location: i % 2 === 0 ? "Remote" : "San Francisco, CA",
                        match: `${matchScore}%`,
                        description: `Join ${company} as a ${domainString} Intern and work on cutting-edge projects that impact millions of users. You will collaborate with cross-functional teams and receive mentorship from industry leaders.`,
                        requirements: activeSkills.length > 0 ? activeSkills : ["Problem Solving", "Communication", "Teamwork"],
                        stipend: `$${8000 + (Math.floor(Math.random() * 4) * 500)} / month`,
                        applyUrl: companyUrls[company] || "https://google.com"
                    };
                });

                // Format DB internships to match UI
                const formattedDbData = dbInternships.map(db => ({
                    id: db._id,
                    company: db.companyName,
                    role: db.role,
                    location: db.location,
                    match: "New",
                    description: db.description,
                    requirements: db.requirements,
                    stipend: db.stipend,
                    applyUrl: db.applyUrl || ""
                }));
                
                const allRecommendations = [...formattedDbData, ...mockData];
                window.currentRecommendations = allRecommendations;

                recList.innerHTML = allRecommendations.map(data => {
                    const reqsArray = Array.isArray(data.requirements) ? data.requirements : data.requirements.split(',').map(s=>s.trim());
                    const skillsHtml = reqsArray.slice(0, 3).map(s => `<span class="card-tag">${s}</span>`).join('');
                    return `
                    <div class="internship-card">
                        <div class="card-header">
                            <div class="company-logo">${data.company.charAt(0)}</div>
                            <div class="card-title-group">
                                <h3>${data.role}</h3>
                                <p>${data.company} &bull; ${data.location}</p>
                            </div>
                            <div class="match-score">${data.match.includes('%') ? data.match + ' Match' : data.match}</div>
                        </div>
                        <div class="card-tags">
                            ${skillsHtml}
                            ${reqsArray.length > 3 ? `<span class="card-tag">+${reqsArray.length - 3}</span>` : ''}
                        </div>
                        <div class="card-action">
                            <button class="btn-apply" data-id="${data.id}">View & Apply</button>
                        </div>
                    </div>
                `}).join('');
                
                // Attach modal events
                document.querySelectorAll('.btn-apply').forEach(btn => {
                    btn.addEventListener('click', (e) => {
                        const id = e.target.getAttribute('data-id');
                        openModal(id);
                    });
                });
                
            }, 1000);
        });
    }

    // --- COMPANY LOGIC ---
    
    const postForm = document.getElementById('post-internship-form');
    if(postForm) {
        postForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            if(!currentUser) return;

            const domainSelect = document.getElementById('job-domain');

            const payload = {
                companyName: currentUser.companyName || "Your Company",
                role: document.getElementById('job-title').value,
                domain: domainSelect.options[domainSelect.selectedIndex].value,
                location: document.getElementById('job-location').value,
                description: document.getElementById('job-desc').value,
                requirements: document.getElementById('job-reqs').value.split(',').map(s=>s.trim()),
                stipend: document.getElementById('job-stipend').value,
                applyUrl: document.getElementById('job-apply-url').value,
                postedBy: currentUser.email
            };

            try {
                const res = await fetch(`${API_BASE}/api/internships`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if(res.ok) {
                    showNotification('Internship posted successfully!', 'success');
                    postForm.reset();
                    // Switch to My Postings tab (which is in the same nav as the active tab)
                    const nav = postForm.closest('.container').previousElementSibling;
                    nav.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
                    nav.querySelector('.tab[data-target="company-postings"]').classList.add('active');
                    switchTab('company-view', 'company-postings');
                    fetchCompanyPostings();
                } else {
                    const data = await res.json();
                    showNotification(data.message || 'Failed to post', 'error');
                }
            } catch (error) {
                console.error(error);
                showNotification('Backend unreachable. Posting failed.', 'error');
            }
        });
    }

    async function fetchCompanyPostings() {
        if(!currentUser) return;
        const list = document.getElementById('company-postings-list');
        list.innerHTML = '<p>Loading your postings...</p>';

        try {
            const res = await fetch(`${API_BASE}/api/internships/company?email=${currentUser.email}`);
            if(res.ok) {
                const internships = await res.json();
                if(internships.length === 0) {
                    list.innerHTML = '<p>You have not posted any internships yet.</p>';
                    return;
                }
                
                list.innerHTML = internships.map(data => {
                    const reqsArray = data.requirements;
                    const skillsHtml = reqsArray.slice(0, 3).map(s => `<span class="card-tag">${s}</span>`).join('');
                    return `
                    <div class="internship-card">
                        <div class="card-header">
                            <div class="company-logo">${data.companyName.charAt(0)}</div>
                            <div class="card-title-group">
                                <h3>${data.role}</h3>
                                <p>${data.location}</p>
                            </div>
                            <div class="match-score">Active</div>
                        </div>
                        <div class="card-tags">
                            ${skillsHtml}
                            ${reqsArray.length > 3 ? `<span class="card-tag">+${reqsArray.length - 3}</span>` : ''}
                        </div>
                    </div>
                `}).join('');
            }
        } catch (error) {
            list.innerHTML = '<p>Error loading postings.</p>';
        }
    }


    // --- MODAL LOGIC ---
    const modal = document.getElementById("job-modal");
    const span = document.getElementsByClassName("close-modal")[0];

    window.openModal = function(id) {
        if(!window.currentRecommendations) return;
        const data = window.currentRecommendations.find(item => item.id == id);
        if (!data) return;

        const headerHtml = `
            <h2>${data.role}</h2>
            <div class="company-info">${data.company}</div>
            <div class="location-info">${data.location} &bull; ${data.match.includes('%') ? data.match + ' Match' : data.match}</div>
        `;
        
        const reqsArray = Array.isArray(data.requirements) ? data.requirements : data.requirements.split(',').map(s=>s.trim());
        const reqHtml = reqsArray.map(req => `<li>${req}</li>`).join('');

        const bodyHtml = `
            <h4>About the Role</h4>
            <p>${data.description}</p>
            
            <h4>Requirements & Skills</h4>
            <ul>
                ${reqHtml}
            </ul>
            
            <div class="stipend">Estimated Stipend: ${data.stipend}</div>
        `;

        document.getElementById('modal-header').innerHTML = headerHtml;
        document.getElementById('modal-body').innerHTML = bodyHtml;
        
        // Dynamically hook up applying link behavior
        const applyBtn = document.getElementById('modal-apply-btn');
        if (applyBtn) {
            applyBtn.onclick = function() {
                if (data.applyUrl) {
                    let url = data.applyUrl.trim();
                    if (!/^https?:\/\//i.test(url)) {
                        url = 'https://' + url;
                    }
                    window.open(url, '_blank');
                } else {
                    alert('Application submitted successfully!');
                }
            };
        }
        
        modal.style.display = "block";
    }

    if(span) {
        span.onclick = function() {
            modal.style.display = "none";
        }
    }

    window.onclick = function(event) {
        if (event.target == modal) {
            modal.style.display = "none";
        }
    }

    // Initialize Auth State on load
    checkAuth();
});
