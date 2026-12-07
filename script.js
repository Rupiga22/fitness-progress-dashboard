document.addEventListener("DOMContentLoaded", () => {
    const $ = (id) => document.getElementById(id);

    const form = $("fitnessForm");
    const historyContainer = $("activityHistory");
    const formMessage = $("formMessage");

    const STORAGE_KEY = "fittrack_activities";
    const THEME_KEY = "fittrack_theme";

    const goals = {
        steps: 10000,
        calories: 500,
        water: 2.5
    };

    let activities = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");

    // Date helpers
    const today = () => {
        const date = new Date();
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    };

    const formatDate = (dateString) => {
        return new Date(dateString + "T00:00:00").toLocaleDateString(
            "en-IN",
            { day: "numeric", month: "short", year: "numeric" }
        );
    };

    if ($("currentDate")) {
        $("currentDate").textContent = new Date().toLocaleDateString(
            "en-IN",
            { weekday: "long", day: "numeric", month: "long", year: "numeric" }
        );
    }

    // Save activities
    function saveActivities() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(activities));
    }

    // Calculate today's totals
    function getTodayActivities() {
        return activities.filter(item => item.date === today());
    }

    function updateDashboard() {
        const todayActivities = getTodayActivities();

        const totals = todayActivities.reduce((result, item) => {
            result.calories += item.calories;
            result.steps += item.steps;
            result.duration += item.duration;
            result.water += item.water;
            return result;
        }, {
            calories: 0,
            steps: 0,
            duration: 0,
            water: 0
        });

        if ($("caloriesValue")) {
            $("caloriesValue").textContent = totals.calories.toLocaleString("en-IN");
        }

        if ($("stepsValue")) {
            $("stepsValue").textContent = totals.steps.toLocaleString("en-IN");
        }

        if ($("workoutValue")) {
            $("workoutValue").textContent = totals.duration;
        }

        if ($("waterValue")) {
            $("waterValue").textContent = totals.water.toFixed(1) + " L";
        }

        updateProgress("steps", totals.steps, goals.steps);
        updateProgress("calories", totals.calories, goals.calories);
        updateProgress("water", totals.water, goals.water);

        renderHistory();
        updateCharts();
    }

    // Update goal progress
    function updateProgress(type, value, goal) {
        const percentage = Math.min((value / goal) * 100, 100);
        const rounded = Math.round(percentage);

        const textElement = $(type + "ProgressText");
        const barElement = $(type + "Progress");

        if (textElement) {
            textElement.textContent = rounded + "%";
        }

        if (barElement) {
            barElement.style.width = rounded + "%";
        }
    }

    // Display activity history
    function renderHistory() {
        if (!historyContainer) return;

        historyContainer.innerHTML = "";

        if (activities.length === 0) {
            historyContainer.innerHTML =
                '<p class="empty-state">No activities yet. Add your first activity!</p>';
            return;
        }

        const sortedActivities = [...activities].sort((a, b) =>
            b.createdAt - a.createdAt
        );

        sortedActivities.forEach(activity => {
            const card = document.createElement("div");
            card.className = "activity-item";

            const details = document.createElement("div");
            details.className = "activity-details";

            const title = document.createElement("h4");
            title.textContent = activity.type;

            const date = document.createElement("p");
            date.textContent = formatDate(activity.date);

            const stats = document.createElement("p");
            stats.textContent =
                `${activity.duration} min · ${activity.calories} kcal · ${activity.steps} steps · ${activity.water} L water`;

            details.append(title, date, stats);

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.textContent = "Delete";
            deleteButton.className = "delete-btn";
            deleteButton.setAttribute("aria-label", "Delete " + activity.type);

            deleteButton.addEventListener("click", () => {
                activities = activities.filter(item => item.id !== activity.id);
                saveActivities();
                updateDashboard();
            });

            card.append(details, deleteButton);
            historyContainer.appendChild(card);
        });
    }

    // Add new activity
    if (form) {
        form.addEventListener("submit", (event) => {
            event.preventDefault();

            const type = $("activityType")?.value.trim();
            const duration = Number($("duration")?.value);
            const calories = Number($("calories")?.value);
            const steps = Number($("steps")?.value);
            const water = Number($("water")?.value);
            const weight = Number($("weight")?.value || 0);

            if (
                !type ||
                !Number.isFinite(duration) ||
                !Number.isFinite(calories) ||
                !Number.isFinite(steps) ||
                !Number.isFinite(water) ||
                duration <= 0 ||
                calories < 0 ||
                steps < 0 ||
                water < 0 ||
                water > 20 ||
                weight < 0
            ) {
                showMessage("Please enter valid activity details.", true);
                return;
            }

            const newActivity = {
                id: Date.now().toString(),
                type,
                duration,
                calories,
                steps,
                water,
                weight,
                date: today(),
                createdAt: Date.now()
            };

            activities.push(newActivity);
            saveActivities();
            updateDashboard();

            form.reset();
            showMessage("Activity added successfully!", false);
        });
    }

    function showMessage(message, isError) {
        if (!formMessage) return;

        formMessage.textContent = message;
        formMessage.style.color = isError ? "#dc2626" : "#16a34a";

        setTimeout(() => {
            formMessage.textContent = "";
        }, 3000);
    }

    // Charts
    let activityChart = null;
    let workoutChart = null;

    function updateCharts() {
        if (typeof Chart === "undefined") return;

        const activityCanvas = $("activityChart");
        const workoutCanvas = $("workoutChart");

        const lastSevenDays = [];

        for (let i = 6; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);

            const year = date.getFullYear();
            const month = String(date.getMonth() + 1).padStart(2, "0");
            const day = String(date.getDate()).padStart(2, "0");

            lastSevenDays.push(`${year}-${month}-${day}`);
        }

        const dailyCalories = lastSevenDays.map(date =>
            activities
                .filter(item => item.date === date)
                .reduce((sum, item) => sum + item.calories, 0)
        );

        const labels = lastSevenDays.map(date =>
            new Date(date + "T00:00:00").toLocaleDateString(
                "en-IN",
                { weekday: "short" }
            )
        );

        const workoutTypes = {};

        activities.forEach(item => {
            workoutTypes[item.type] =
                (workoutTypes[item.type] || 0) + item.duration;
        });

        if (activityCanvas) {
            if (activityChart) activityChart.destroy();

            activityChart = new Chart(activityCanvas, {
                type: "bar",
                data: {
                    labels,
                    datasets: [{
                        label: "Calories Burned",
                        data: dailyCalories,
                        backgroundColor: "#6366f1",
                        borderRadius: 7
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            display: false
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: true
                        }
                    }
                }
            });
        }

        if (workoutCanvas) {
            if (workoutChart) workoutChart.destroy();

            workoutChart = new Chart(workoutCanvas, {
                type: "doughnut",
                data: {
                    labels: Object.keys(workoutTypes),
                    datasets: [{
                        data: Object.values(workoutTypes),
                        backgroundColor: [
                            "#6366f1",
                            "#06b6d4",
                            "#f59e0b",
                            "#10b981",
                            "#ec4899",
                            "#8b5cf6"
                        ],
                        borderWidth: 2
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false
                }
            });
        }
    }

    // CSV export
    const exportButton = $("exportBtn");

    if (exportButton) {
        exportButton.addEventListener("click", () => {
            if (activities.length === 0) {
                alert("There are no activities to export.");
                return;
            }

            const headers = [
                "Date",
                "Activity",
                "Duration (min)",
                "Calories",
                "Steps",
                "Water (L)",
                "Weight"
            ];

            const rows = activities.map(item => [
                item.date,
                item.type,
                item.duration,
                item.calories,
                item.steps,
                item.water,
                item.weight
            ]);

            const csvContent = [headers, ...rows]
                .map(row =>
                    row.map(value =>
                        `"${String(value).replace(/"/g, '""')}"`
                    ).join(",")
                )
                .join("\n");

            const blob = new Blob(
                ["\uFEFF" + csvContent],
                { type: "text/csv;charset=utf-8;" }
            );

            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");

            link.href = url;
            link.download = "fittrack-activity-report.csv";
            link.click();

            URL.revokeObjectURL(url);
        });
    }

    // Dark and light theme
    const themeButton = $("themeToggle");

    function applyTheme(theme) {
        document.body.classList.toggle("dark-mode", theme === "dark");
        localStorage.setItem(THEME_KEY, theme);
    }

    applyTheme(localStorage.getItem(THEME_KEY) || "light");

    if (themeButton) {
        themeButton.addEventListener("click", () => {
            const isDark = document.body.classList.contains("dark-mode");
            applyTheme(isDark ? "light" : "dark");
        });
    }

    // Mobile sidebar
    const menuButton = $("menuToggle");
    const sidebar = $("sidebar");

    if (menuButton && sidebar) {
        menuButton.addEventListener("click", () => {
            sidebar.classList.toggle("open");
        });
    }

    // Navigation active state
    document.querySelectorAll(".nav-link").forEach(link => {
        link.addEventListener("click", () => {
            document.querySelectorAll(".nav-link").forEach(item => {
                item.classList.remove("active");
            });

            link.classList.add("active");

            if (sidebar) {
                sidebar.classList.remove("open");
            }
        });
    });

    // Initial dashboard display
    updateDashboard();
});
