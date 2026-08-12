// Database initialized (Loads from browser memory or starts empty)
let cars = JSON.parse(localStorage.getItem('myHotWheelsCollection')) || [];

// --- Mode Management (Admin vs Public Mode) ---
let isPublicMode = localStorage.getItem('isPublicMode') === 'true';

function applySiteMode() {
    const scannerNavItem = document.getElementById('scannerNavItem');
    const modeBtn = document.getElementById('modeToggleBtn');
    
    if (isPublicMode) {
        if (scannerNavItem) scannerNavItem.style.display = 'none';
        if (modeBtn) {
            modeBtn.innerText = '🌐 Mode: Public';
            modeBtn.classList.add('public');
        }
        if (document.getElementById('add')?.classList.contains('active')) {
            switchTab('home', document.querySelector('.nav-item button'));
        }
    } else {
        if (scannerNavItem) scannerNavItem.style.display = 'block';
        if (modeBtn) {
            modeBtn.innerText = '⚙️ Mode: Admin';
            modeBtn.classList.remove('public');
        }
    }
    renderCatalog(cars);
}

function toggleSiteMode() {
    isPublicMode = !isPublicMode;
    localStorage.setItem('isPublicMode', isPublicMode);
    applySiteMode();
}

// --- Save Local Collection Memory & Deduplicate ---
function saveCollection() {
    const uniqueCars = [];
    const seenImages = new Set();

    for (const car of cars) {
        if (!seenImages.has(car.image)) {
            seenImages.add(car.image);
            uniqueCars.push(car);
        }
    }
    cars = uniqueCars;
    localStorage.setItem('myHotWheelsCollection', JSON.stringify(cars));
}

// --- Tab Switching Navigation Engine ---
function switchTab(sectionId, btn) {
    document.querySelectorAll('.page-section').forEach(sec => sec.classList.remove('active'));
    document.querySelectorAll('.nav-item button').forEach(b => b.classList.remove('active'));
    
    const targetSection = document.getElementById(sectionId);
    if (targetSection) targetSection.classList.add('active');
    if (btn) btn.classList.add('active');

    const searchInput = document.getElementById('searchInput');
    const pageTitle = document.getElementById('pageTitle');

    if (sectionId === 'home') {
        if (searchInput) searchInput.style.display = 'block';
        if (pageTitle) pageTitle.innerText = 'Main Collection';
    } else {
        if (searchInput) searchInput.style.display = 'none';
        if (pageTitle) pageTitle.innerText = sectionId.toUpperCase();
    }
}

// --- Render Catalog Grid ---
function renderCatalog(carList) {
    const catalog = document.getElementById('carCatalog');
    if (!catalog) return;
    
    catalog.innerHTML = '';

    if (carList.length === 0) {
        catalog.innerHTML = `<div style="grid-column: 1 / -1; text-align: center; padding: 40px;" class="skeuo-glass">
            <h2>No cars in vault yet!</h2>
            <p style="margin-top: 10px; color: #ccc;">Use the Upload Photos tab in Admin mode to add your cars.</p>
        </div>`;
        return;
    }

    carList.forEach((car, index) => {
        const card = document.createElement('div');
        card.className = 'car-card skeuo-glass';
        card.onclick = (e) => {
            if (!e.target.classList.contains('edit-btn') && !e.target.classList.contains('delete-btn')) {
                openModal(car);
            }
        };

        const adminControls = !isPublicMode ? `
            <div style="display: flex; gap: 5px; margin-top: 10px;">
                <button class="edit-btn" style="flex: 1;" onclick="editCarInfo(${index})">✏️ Edit</button>
                <button class="delete-btn" style="background: #e63946; color: white; border: none; padding: 6px; border-radius: 5px; font-weight: bold; cursor: pointer;" onclick="deleteCar(${index})">🗑️</button>
            </div>
        ` : '';

        card.innerHTML = `
            <div class="img-container">
                <img class="car-img" src="${car.image}" alt="${car.name}" loading="lazy">
            </div>
            <div class="car-title">${car.name}</div>
            <div class="car-details">
                <span>YEAR: ${car.year}</span>
                <span class="tag">${car.series}</span>
            </div>
            ${adminControls}
        `;
        catalog.appendChild(card);
    });
}

// --- Delete Car ---
function deleteCar(index) {
    cars.splice(index, 1);
    saveCollection();
    renderCatalog(cars);
}

// --- Rename / Edit Details ---
function editCarInfo(index) {
    const car = cars[index];
    const newName = prompt("Enter exact Hot Wheels Casting Name:", car.name);
    if (newName === null) return;

    const newYear = prompt("Enter Release Year:", car.year);
    const newSeries = prompt("Enter Series / Edition:", car.series);

    car.name = newName || car.name;
    car.year = newYear || car.year;
    car.series = newSeries || car.series;

    saveCollection();
    renderCatalog(cars);
}

// --- Modal Display Handlers ---
function openModal(car) {
    document.getElementById('modalTitle').innerText = car.name;
    document.getElementById('modalImg').src = car.image;
    document.getElementById('modalSeries').innerText = `Series: ${car.series}`;
    document.getElementById('modalYear').innerText = `Release Year: ${car.year}`;
    document.getElementById('modalDesc').innerText = car.desc || "Hot Wheels collectible casting.";
    document.getElementById('carModal').style.display = 'flex';
}

function closeModal() {
    document.getElementById('carModal').style.display = 'none';
}

// --- Live Search Filter ---
function filterCars() {
    const query = document.getElementById('searchInput').value.toLowerCase();
    const filtered = cars.filter(car => 
        car.name.toLowerCase().includes(query) || 
        car.series.toLowerCase().includes(query)
    );
    renderCatalog(filtered);
}

// --- Direct Cloudinary Upload Engine ---
async function uploadToCloudServer(file) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', 'HotWheels'); 

    const response = await fetch('https://api.cloudinary.com/v1_1/cacjhskb/image/upload', {
        method: 'POST',
        body: formData
    });

    if (!response.ok) {
        throw new Error(`Cloudinary upload failed with status ${response.status}`);
    }

    const data = await response.json();
    return data.secure_url;
}

// Delay helper to stay under rate limits
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

// --- Reset Stored Key Helper ---
function resetGroqKey() {
    localStorage.removeItem('groq_key');
    alert("Groq API key reset! You will be asked for a new key on your next scan.");
}

// --- Helper: Clean JSON Output from LLM ---
function cleanAndParseJSON(rawText) {
    let contentStr = rawText.trim();

    // 1. Strip out reasoning/thinking blocks (<think>...</think>) including multiline content
    contentStr = contentStr.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

    // 2. Strip out markdown code block fences if present
    if (contentStr.startsWith("```")) {
        contentStr = contentStr.replace(/```json|```/g, "").trim();
    }

    // 3. Locate and extract exact JSON boundaries ({ ... })
    const startIdx = contentStr.indexOf('{');
    const endIdx = contentStr.lastIndexOf('}');

    if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
        contentStr = contentStr.substring(startIdx, endIdx + 1);
    } else {
        throw new Error("No valid JSON object structure found in AI response.");
    }

    return JSON.parse(contentStr);
}

// --- Groq Vision Identification Engine ---
async function identifyCarGroq(imageUrl) {
    let apiKey = localStorage.getItem('groq_key');
    if (!apiKey) {
        apiKey = prompt("Enter your free Groq API Key (starts with gsk_):");
        if (apiKey) {
            localStorage.setItem('groq_key', apiKey.trim());
        } else {
            throw new Error("No Groq API key provided.");
        }
    }

    // Supported vision models in order of priority
    const visionModels = [
        "llama-3.2-11b-vision-preview",
        "llama-3.2-90b-vision-preview",
        "qwen/qwen3.6-27b"
    ];

    let lastError = null;

    for (const modelName of visionModels) {
        try {
            const response = await fetch("[https://api.groq.com/openai/v1/chat/completions](https://api.groq.com/openai/v1/chat/completions)", {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${apiKey}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    model: modelName,
                    messages: [
                        {
                            role: "user",
                            content: [
                                {
                                    type: "text",
                                    text: `You are an expert Hot Wheels collector and historian. Analyze this photo carefully.
Determine its SPECIFIC Edition or Sub-series based on packaging, paint, graphics, or casting style.

Return ONLY a raw valid JSON object with these 4 keys (no markdown text or code blocks outside the JSON):
{
  "name": "exact casting/car name",
  "year": 2026,
  "series": "exact series or edition",
  "desc": "1-sentence collector summary"
}`
                                },
                                {
                                    type: "image_url",
                                    image_url: { url: imageUrl }
                                }
                            ]
                        }
                    ],
                    temperature: 0.1,
                    max_tokens: 300
                })
            });

            if (!response.ok) {
                if (response.status === 401 || response.status === 403) {
                    localStorage.removeItem('groq_key');
                    throw new Error("Invalid or expired Groq API key. Stored key removed.");
                }
                const errData = await response.json().catch(() => ({}));
                throw new Error(`Model ${modelName} returned status ${response.status}: ${errData.error?.message || "Request failed"}`);
            }

            const data = await response.json();
            const rawContent = data.choices[0]?.message?.content;
            
            if (!rawContent) {
                throw new Error("Empty response received from Groq API.");
            }

            return cleanAndParseJSON(rawContent);

        } catch (err) {
            console.warn(`Attempt with ${modelName} failed:`, err.message);
            lastError = err;
            if (err.message.includes("Invalid or expired")) {
                throw err;
            }
        }
    }

    throw lastError || new Error("All Groq vision models failed to process image.");
}

// --- Batch Process Upload ---
async function processBatchCarUpload() {
    const fileInput = document.getElementById('carImageInput');
    const files = fileInput.files;
    const progressDiv = document.getElementById('uploadProgress');

    if (!files || files.length === 0) {
        return alert("Please select your photos first!");
    }

    progressDiv.style.display = 'block';
    let successCount = 0;
    let skippedCount = 0;

    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        
        try {
            // 1. Upload photo to Cloudinary
            progressDiv.innerText = `⏳ [${i + 1}/${files.length}] Uploading image: ${file.name}...`;
            const uploadedImageUrl = await uploadToCloudServer(file);

            // 2. Skip duplicates
            if (cars.some(car => car.image === uploadedImageUrl)) {
                skippedCount++;
                continue;
            }

            // 3. Groq AI Identification
            progressDiv.innerText = `🔍 [${i + 1}/${files.length}] Groq AI Scanning casting & edition details...`;
            
            let carDetails;
            try {
                carDetails = await identifyCarGroq(uploadedImageUrl);
            } catch (aiErr) {
                console.warn(`AI Scan skipped for photo ${i + 1}:`, aiErr);
                carDetails = {
                    name: `Hot Wheels Casting #${cars.length + 1}`,
                    year: 2026,
                    series: "Mainline",
                    desc: "Uploaded diecast car."
                };
            }

            cars.unshift({
                name: carDetails.name || `Hot Wheels Casting #${cars.length + 1}`,
                year: carDetails.year || 2026,
                series: carDetails.series || "Mainline",
                desc: carDetails.desc || "Hot Wheels collectible.",
                image: uploadedImageUrl
            });

            successCount++;
            saveCollection();
            renderCatalog(cars);

            // 4. Pause briefly between photos to protect API rate limits
            if (i < files.length - 1) {
                progressDiv.innerText = `⏳ Pausing 3s between photos...`;
                await delay(3000); 
            }

        } catch (error) {
            console.error(`Error processing ${file.name}:`, error);
        }
    }

    progressDiv.innerText = `✅ Success! Added ${successCount} cars (${skippedCount} duplicates skipped).`;
    fileInput.value = '';

    setTimeout(() => {
        progressDiv.style.display = 'none';
        switchTab('home', document.querySelector('.nav-item button'));
    }, 3000);
}

// Initial state application
saveCollection();
applySiteMode();