// ==========================================
// CUTM ACADEMIC HUB - AWS INTEGRATION
// ==========================================

const API_BASE_URL = "https://i038o3yzpe.execute-api.ap-south-1.amazonaws.com";


let resources = [];

let saved = JSON.parse(localStorage.getItem("cutmSaved") || "[]");

let pending = JSON.parse(localStorage.getItem("cutmPending") || "[]");

let activeView = "overview";

const $ = id => document.getElementById(id);


// ==========================================
// LOCAL STORAGE
// ==========================================

function persist() {
    localStorage.setItem("cutmSaved", JSON.stringify(saved));
    localStorage.setItem("cutmPending", JSON.stringify(pending));
}

// ==========================================
// LOAD APPROVED RESOURCES FROM AWS
// ==========================================

async function loadResources() {
    try {
        const token = await window.getCognitoAccessToken();

        const response = await fetch(`${API_BASE_URL}/resources`, {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        if (!response.ok) {
            throw new Error(`API request failed: ${response.status}`);
        }

        const data = await response.json();

        resources = (data.resources || []).map(item => ({
            id: item.resourceId,
            title: item.title,
            type: item.type,
            branch: item.branch,
            semester: item.semester,
            subject: item.subject,
            year: item.year,
            description: item.description,
            date: item.createdAt,
            fileKey: item.fileKey,
            fileName: item.fileName
        }));

        renderAll();

        console.log("AWS resources loaded:", resources);

    } catch (error) {
        console.error("Failed to load AWS resources:", error);
        toast("Could not load resources from AWS.");
    }
}

// ==========================================
// LOAD PENDING SUBMISSIONS FROM AWS
// ==========================================

async function loadPendingResources() {
    try {
        const token = await window.getCognitoAccessToken();

        const response = await fetch(
            `${API_BASE_URL}/admin/resources`,
            {
                method: "GET",
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to load submissions");
        }

        pending = (data.resources || []).map(item => ({
            id: item.resourceId,
            title: item.title,
            type: item.type,
            branch: item.branch,
            semester: item.semester,
            subject: item.subject,
            year: item.year,
            description: item.description,
            fileName: item.fileName,
            fileKey: item.fileKey,
            date: item.createdAt
        }));

        renderAdmin();

        console.log("Pending submissions loaded:", pending);

    } catch (error) {
        console.error("Admin queue error:", error);
        toast(error.message || "Could not load admin submissions.");
    }
}

// ==========================================
// UTILITY FUNCTIONS
// ==========================================

function esc(s = "") {
    return String(s).replace(/[&<>"']/g, c => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[c]));
}

function tagClass(t) {
    return t === "Previous Year Paper" ? "pyq" :
        t === "Notes" ? "notes" :
        t === "Lab Manual" ? "lab" : "";
}


// ==========================================
// RESOURCE CARDS
// ==========================================

function card(r) {
    return `
    <article class="resource-card">
        <div class="card-top">
            <span class="type-tag ${tagClass(r.type)}">${esc(r.type)}</span>

            <button class="save-btn ${saved.includes(r.id) ? "saved" : ""}"
                data-save="${esc(r.id)}"
                aria-label="Save resource">
                ${saved.includes(r.id) ? "♥" : "♡"}
            </button>
        </div>

        <h3>${esc(r.title)}</h3>

        <p>${esc(r.description)}</p>

        <div class="card-meta">
            <span>⌑ ${esc(r.branch)}</span>
            <span>· Semester ${esc(r.semester)}</span>
            <span>· ${esc(r.subject)}</span>
        </div>

        <div class="card-bottom">
            <small>${esc(r.year || "Academic resource")}</small>
            <button data-detail="${esc(r.id)}">View details →</button>
        </div>
    </article>`;
}

function renderCards(target, list) {
    $(target).innerHTML = list.map(card).join("");
}


// ==========================================
// DASHBOARD STATISTICS
// ==========================================

function stats() {
    $("totalStat").textContent = resources.length;

    $("qbStat").textContent =
        resources.filter(r => r.type === "Question Bank").length;

    $("pyqStat").textContent =
        resources.filter(r => r.type === "Previous Year Paper").length;

    $("savedStat").textContent = saved.length;

    $("savedCount").textContent = saved.length;
}

function renderAll() {
    stats();

    renderCards("recentGrid", [...resources].slice(0, 3));

    filterResources();

    renderSaved();

    renderAdmin();
}


// ==========================================
// NAVIGATION
// ==========================================

function showView(view) {
    activeView = view;

    document.querySelectorAll(".page").forEach(p =>
        p.classList.add("hidden")
    );

    $(view + "View").classList.remove("hidden");

    document.querySelectorAll(".nav-item").forEach(b =>
        b.classList.toggle("active", b.dataset.view === view)
    );

    $("crumbText").textContent = ({
        overview: "Overview",
        explore: "Explore resources",
        saved: "Saved resources",
        submit: "Contribute material",
        admin: "Review submissions"
    })[view];

    $("sidebar").classList.remove("open");

    if (view === "explore") loadResources();

    if (view === "saved") renderSaved();

    if (view === "admin") loadPendingResources();

    window.scrollTo(0, 0);
}


// ==========================================
// CLICK EVENTS
// ==========================================

document.addEventListener("click", e => {

    const v = e.target.closest("[data-view]");

    if (v) showView(v.dataset.view);

    const s = e.target.closest("[data-save]");

    if (s) {
        const id = s.dataset.save;

        saved = saved.includes(id)
            ? saved.filter(x => x !== id)
            : [...saved, id];

        persist();

        renderAll();

        toast(saved.includes(id)
            ? "Added to saved resources"
            : "Removed from saved resources");
    }

    const d = e.target.closest("[data-detail]");

    if (d) showDetail(d.dataset.detail);

});


// ==========================================
// SEARCH AND FILTERS
// ==========================================

function filterResources() {

    const q = $("searchInput").value.toLowerCase();

    const t = $("typeFilter").value;

    const b = $("branchFilter").value;

    const s = $("semesterFilter").value;

    const list = resources.filter(r =>
        (!q || [r.title, r.subject, r.description, r.type]
            .join(" ").toLowerCase().includes(q)) &&
        (!t || r.type === t) &&
        (!b || r.branch === b) &&
        (!s || r.semester === s)
    );

    renderCards("resourceGrid", list);

    $("resultCount").textContent =
        `${list.length} resource${list.length === 1 ? "" : "s"}`;

    $("emptyState").classList.toggle("hidden", list.length > 0);
}

function renderSaved() {

    const list = resources.filter(r => saved.includes(r.id));

    renderCards("savedGrid", list);

    $("savedEmpty").classList.toggle("hidden", list.length > 0);
}


// ==========================================
// RESOURCE DETAILS
// ==========================================

function showDetail(id) {

    const r = resources.find(x => x.id === id);

    if (!r) return;

    $("modalContent").innerHTML = `
        <span class="type-tag ${tagClass(r.type)}">${esc(r.type)}</span>

        <h2>${esc(r.title)}</h2>

        <p>${esc(r.description)}</p>

        <div class="modal-meta">
            <span>${esc(r.branch)}</span>
            <span>Semester ${esc(r.semester)}</span>
            <span>${esc(r.subject)}</span>
            <span>${esc(r.year || "")}</span>
        </div>

        <p>
            <b>File status:</b>
            ${r.fileKey
                ? "PDF uploaded to AWS S3."
                : "No document attached to this resource."}
        </p>

        ${r.fileKey ? `
            <button class="btn primary" id="modalDownload">
                Download PDF
            </button>
        ` : ""}

        <button class="btn primary" id="modalSave">
            ${saved.includes(id) ? "Remove from saved" : "Save resource"}
        </button>
    `;

    $("modal").classList.remove("hidden");

    // DOWNLOAD PDF
    if (r.fileKey) {

        $("modalDownload").onclick = async () => {

            const button = $("modalDownload");

            try {

                button.disabled = true;
                button.textContent = "Preparing download...";

                const token = await window.getCognitoAccessToken();

                const response = await fetch(
                    `${API_BASE_URL}/resources/download?resourceId=${encodeURIComponent(r.id)}`,
                    {
                        method: "GET",
                        headers: {
                            "Authorization": `Bearer ${token}`
                        }
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.error || "Download failed."
                    );
                }

                if (!data.downloadUrl) {
                    throw new Error("Download URL was not generated.");
                }

                window.location.assign(data.downloadUrl);

                button.textContent = "Download started";

            } catch (error) {

                console.error("Download error:", error);

                toast(error.message || "Unable to download PDF.");

                button.disabled = false;
                button.textContent = "Download PDF";

            }
        };
    }

    // SAVE RESOURCE
    $("modalSave").onclick = () => {

        saved = saved.includes(id)
            ? saved.filter(x => x !== id)
            : [...saved, id];

        persist();

        renderAll();

        $("modalSave").textContent =
            saved.includes(id) ? "Remove from saved" : "Save resource";

        toast("Saved list updated");
    };
}

$("modalClose").onclick = () =>
    $("modal").classList.add("hidden");

$("modal").onclick = e => {
    if (e.target === $("modal")) {
        $("modal").classList.add("hidden");
    }
};


// ==========================================
// SEARCH EVENT LISTENERS
// ==========================================

["searchInput", "typeFilter", "branchFilter", "semesterFilter"]
    .forEach(id =>
        $(id).addEventListener(
            id === "searchInput" ? "input" : "change",
            filterResources
        )
    );

$("clearFilters").onclick = () => {

    $("searchInput").value = "";

    $("typeFilter").value = "";

    $("branchFilter").value = "";

    $("semesterFilter").value = "";

    filterResources();
};


// ==========================================
// AWS S3 + DYNAMODB PDF UPLOAD
// ==========================================

$("submitForm").onsubmit = async e => {

    e.preventDefault();

    const f = e.target;
    const fd = new FormData(f);
    const file = $("fileInput").files[0];

    try {

        // 1. Validate PDF

        if (!file) {
            throw new Error("Please select a PDF file.");
        }

        if (
            file.type !== "application/pdf" ||
            file.size > 5 * 1024 * 1024
        ) {
            throw new Error("Select a PDF file no larger than 5 MB.");
        }

        // 2. Get Cognito access token

        const token = await window.getCognitoAccessToken();

        if (!token) {
            throw new Error("Please log in again.");
        }

        const headers = {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json"
        };

        // 3. Request S3 pre-signed URL

        message("Generating secure upload link...");

        const apiResponse = await fetch(
            `${API_BASE_URL}/resources/upload-url`,
            {
                method: "POST",
                headers,
                body: JSON.stringify({
                    filename: file.name,
                    contentType: file.type
                })
            }
        );

        const data = await apiResponse.json();

        if (!apiResponse.ok) {
            throw new Error(
                data.error || "Could not generate upload URL."
            );
        }

        // 4. Upload PDF to S3

        message("Uploading PDF to AWS S3...");

        const uploadResponse = await fetch(data.uploadUrl, {
            method: "PUT",
            headers: {
                "Content-Type": "application/pdf"
            },
            body: file
        });

        if (!uploadResponse.ok) {
            throw new Error("PDF upload to S3 failed.");
        }

        // 5. Prepare resource metadata

        const item = {
            title: fd.get("title"),
            type: fd.get("type"),
            branch: fd.get("branch"),
            semester: fd.get("semester"),
            year: fd.get("year"),
            subject: fd.get("subject"),
            description:
                fd.get("description") || "Student-submitted resource.",
            fileName: file.name,
            fileKey: data.fileKey
        };

        // 6. Save metadata in DynamoDB through API Gateway

        message("Saving resource information to DynamoDB...");

        const dbResponse = await fetch(
            `${API_BASE_URL}/resources`,
            {
                method: "POST",
                headers,
                body: JSON.stringify(item)
            }
        );

        const savedData = await dbResponse.json();

        if (!dbResponse.ok) {
            throw new Error(
                savedData.error || "Failed to save resource in DynamoDB."
            );
        }

        // 7. Update local demo moderation queue

        const localItem = {
            ...item,
            id: savedData.resourceId,
            date: new Date().toISOString().slice(0, 10)
        };

        pending.unshift(localItem);

        persist();

        // 8. Reset form

        f.reset();

        $("fileLabel").textContent = "Choose a PDF file";

        // 9. Success

        message("PDF uploaded and resource saved successfully!");

        renderAdmin();

    }

    catch (error) {

        console.error("Upload error:", error);

        message(error.message || "Upload failed.", true);

    }

};


// ==========================================
// FORM MESSAGES
// ==========================================

function message(t, err) {

    $("formMessage").textContent = t;

    $("formMessage").style.color =
        err ? "#c45e6b" : "#31936b";

}


// ==========================================
// ADMIN MODERATION
// ==========================================

function renderAdmin() {

    $("adminList").innerHTML = pending.map(r => `

        <div class="admin-row">

            <div>

                <b>${esc(r.title)}</b>

                <small>
                    ${esc(r.type)} ·
                    ${esc(r.branch)} ·
                    Semester ${esc(r.semester)} ·
                    ${esc(r.subject)}
                    ${r.fileName
                        ? "· " + esc(r.fileName)
                        : "· No PDF attached"}
                </small>

            </div>

            <div class="admin-actions">

                <button class="approve" data-approve="${esc(r.id)}">
                    Approve
                </button>

                <button class="reject" data-reject="${esc(r.id)}">
                    Reject
                </button>

            </div>

        </div>

    `).join("");

    $("adminEmpty").classList.toggle("hidden", pending.length > 0);

}


// ==========================================
// AWS APPROVE / REJECT SUBMISSIONS
// ==========================================

document.addEventListener("click", async e => {

    const approveBtn = e.target.closest("[data-approve]");
    const rejectBtn = e.target.closest("[data-reject]");

    if (!approveBtn && !rejectBtn) return;

    const button = approveBtn || rejectBtn;
    const resourceId = button.dataset.approve || button.dataset.reject;

    const action = approveBtn ? "approve" : "reject";

    try {

        button.disabled = true;

        const token = await window.getCognitoAccessToken();

        const response = await fetch(
            `${API_BASE_URL}/admin/resources/${action}`,
            {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    resourceId: resourceId
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Moderation failed.");
        }

        toast(
            action === "approve"
                ? "Resource approved successfully!"
                : "Resource rejected successfully!"
        );

        await loadPendingResources();

        if (action === "approve") {
            await loadResources();
        }

    } catch (error) {

        console.error("Moderation error:", error);

        toast(error.message || "Unable to process submission.");

        button.disabled = false;

    }

});


// ==========================================
// DARK MODE
// ==========================================

$("themeBtn").onclick = () => {

    document.body.classList.toggle("dark");

    localStorage.setItem(
        "cutmDark",
        document.body.classList.contains("dark")
    );

};

if (localStorage.getItem("cutmDark") === "true") {
    document.body.classList.add("dark");
}


// ==========================================
// MOBILE SIDEBAR
// ==========================================

$("menuBtn").onclick = () =>
    $("sidebar").classList.toggle("open");


// ==========================================
// TOAST NOTIFICATIONS
// ==========================================

function toast(t) {

    $("toast").textContent = t;

    $("toast").classList.add("show");

    setTimeout(
        () => $("toast").classList.remove("show"),
        2200
    );

}


// ==========================================
// KEYBOARD SHORTCUTS
// ==========================================

document.addEventListener("keydown", e => {

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {

        e.preventDefault();

        showView("explore");

        $("searchInput").focus();

    }

    if (e.key === "Escape") {
        $("modal").classList.add("hidden");
    }

});


// ==========================================
// INITIALIZE APPLICATION
// ==========================================

renderAll();