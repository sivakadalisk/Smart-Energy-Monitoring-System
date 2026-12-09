// ==========================================
// SMART ENERGY MONITORING SYSTEM
// VERSION 5 - COMPLETE UPDATED CODE
// SMART REPORT + LOCAL STORAGE + PDF PRINT
// ==========================================

const STORAGE_KEY = "smartEnergyMonitoring_v4";

function readSavedState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : {};
    } catch (error) {
        console.warn("Could not read saved project data:", error);
        return {};
    }
}

const savedState = readSavedState();

function getValidAppliances(items) {
    if (!Array.isArray(items)) return [];

    return items.filter(item =>
        item &&
        typeof item.name === "string" &&
        item.name.trim() !== "" &&
        Number.isFinite(Number(item.watts)) && Number(item.watts) > 0 &&
        Number.isInteger(Number(item.quantity)) && Number(item.quantity) > 0 &&
        Number.isFinite(Number(item.hours)) && Number(item.hours) >= 0 && Number(item.hours) <= 24
    ).map(item => ({
        name: item.name.trim(),
        watts: Number(item.watts),
        quantity: Number(item.quantity),
        hours: Number(item.hours)
    }));
}

let appliances = getValidAppliances(savedState.appliances);
let energyChart = null;
let applianceChart = null;
let reportData = null;
let lastMeterBill = savedState.lastMeterBill || null;
let lastPowerAnalysis = savedState.lastPowerAnalysis || null;

function saveAppState() {
    try {
        const tariffInput = document.getElementById("tariff");

        const state = {
            appliances,
            tariff: tariffInput ? tariffInput.value : "6",
            previousReading: document.getElementById("previous")?.value ?? "",
            currentReading: document.getElementById("current")?.value ?? "",
            voltage: document.getElementById("voltage")?.value ?? "",
            currentValue: document.getElementById("currentValue")?.value ?? "",
            powerFactor: document.getElementById("pf")?.value ?? "",
            lastMeterBill,
            lastPowerAnalysis
        };

        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));

    } catch (error) {
        console.warn("Could not save project data:", error);

        const message = document.getElementById("applianceMessage");

        if (message) {
            message.textContent =
                "Browser storage is unavailable. Your data may not remain after refresh.";
        }
    }
}

function restoreSavedInputs() {

    const fields = {
        tariff: savedState.tariff,
        previous: savedState.previousReading,
        current: savedState.currentReading,
        voltage: savedState.voltage,
        currentValue: savedState.currentValue,
        pf: savedState.powerFactor
    };

    Object.entries(fields).forEach(([id, value]) => {

        const field = document.getElementById(id);

        if (field && value !== undefined && value !== null) {
            field.value = value;
        }

    });

    if (lastMeterBill) {

        document.getElementById("billResult").innerHTML = `
            <strong>Previous Reading:</strong> ${lastMeterBill.previous} kWh<br>
            <strong>Current Reading:</strong> ${lastMeterBill.current} kWh<br>
            <strong>Units Consumed:</strong> ${Number(lastMeterBill.units).toFixed(2)} kWh<br>
            <strong>Rate per Unit:</strong> ₹${Number(lastMeterBill.tariff).toFixed(2)}<br>
            <strong>Estimated Meter Bill:</strong> ₹${Number(lastMeterBill.bill).toFixed(2)}<br>
            <small>Basic energy charge only. Actual bills may include additional charges.</small>
        `;
    }

    if (lastPowerAnalysis) {

        document.getElementById("powerResult").innerHTML = `
            <strong>Voltage:</strong> ${lastPowerAnalysis.voltage} V<br>
            <strong>Current:</strong> ${lastPowerAnalysis.current} A<br>
            <strong>Power Factor:</strong> ${lastPowerAnalysis.pf}<br>
            <strong>Apparent Power:</strong> ${Number(lastPowerAnalysis.apparentPower).toFixed(2)} VA<br>
            <strong>Active Power:</strong> ${Number(lastPowerAnalysis.activePower).toFixed(2)} W<br>
            <strong>Reactive Power:</strong> ${Number(lastPowerAnalysis.reactivePower).toFixed(2)} VAR<br>
            <strong>Power Factor Status:</strong> ${escapeHTML(lastPowerAnalysis.status)}
        `;
    }
}


// ==========================================
// 1. ADD APPLIANCE
// ==========================================

function addAppliance() {

    const name = document.getElementById("applianceName").value.trim();
    const wattsInput = document.getElementById("wattage").value;
    const quantityInput = document.getElementById("quantity").value;
    const hoursInput = document.getElementById("hours").value;

    const watts = Number(wattsInput);
    const quantity = Number(quantityInput);
    const hours = Number(hoursInput);

    if (
        !name ||
        wattsInput === "" ||
        quantityInput === "" ||
        hoursInput === "" ||
        !Number.isFinite(watts) ||
        !Number.isFinite(quantity) ||
        !Number.isFinite(hours) ||
        watts <= 0 ||
        quantity <= 0 ||
        !Number.isInteger(quantity) ||
        hours < 0 ||
        hours > 24
    ) {
        alert("Please enter valid appliance details.");
        return;
    }

    appliances.push({ name, watts, quantity, hours });

    document.getElementById("applianceName").value = "";
    document.getElementById("wattage").value = "";
    document.getElementById("quantity").value = "1";
    document.getElementById("hours").value = "";

    reportData = null;
    document.getElementById("downloadButton").disabled = true;

    updateDashboard();
}


// ==========================================
// 2. UPDATE DASHBOARD
// ==========================================

function updateDashboard() {

    let totalLoad = 0;
    let dailyEnergy = 0;

    const table = document.getElementById("applianceTable");
    table.innerHTML = "";

    appliances.forEach((item, index) => {

        const load = item.watts * item.quantity;
        const energy = load * item.hours / 1000;

        totalLoad += load;
        dailyEnergy += energy;

        table.innerHTML += `
            <tr>
                <td>${escapeHTML(item.name)}</td>
                <td>${item.watts} W</td>
                <td>${item.quantity}</td>
                <td>${item.hours}</td>
                <td>${energy.toFixed(3)} kWh</td>
                <td>
                    <button class="delete-btn"
                    onclick="removeAppliance(${index})">
                    Remove
                    </button>
                </td>
            </tr>
        `;
    });

    const monthlyEnergy = dailyEnergy * 30;
    const tariff = Number(document.getElementById("tariff").value) || 0;

    document.getElementById("totalLoad").textContent =
        totalLoad.toFixed(2) + " W";

    document.getElementById("dailyEnergy").textContent =
        dailyEnergy.toFixed(2) + " kWh";

    document.getElementById("monthlyEnergy").textContent =
        monthlyEnergy.toFixed(2) + " kWh";

    document.getElementById("estimatedBill").textContent =
        "₹" + (monthlyEnergy * tariff).toFixed(2);

    document.getElementById("applianceMessage").textContent =
        appliances.length === 0
            ? "No appliances added yet."
            : appliances.length + " appliance(s) added successfully.";

    updateChart(dailyEnergy);
    updateApplianceChart();
    saveAppState();
}


// ==========================================
// 3. REMOVE APPLIANCE
// ==========================================

function removeAppliance(index) {

    appliances.splice(index, 1);

    reportData = null;

    document.getElementById("downloadButton").disabled = true;

    document.getElementById("reportPreview").innerHTML = `
        <div class="empty-report">
            <div class="report-icon">📊</div>
            <h3>Report Needs Updating</h3>
            <p>Click Generate Report to create a fresh analysis.</p>
        </div>
    `;

    updateDashboard();
}


// ==========================================
// 4. CLEAR ALL APPLIANCES
// ==========================================

function clearAllAppliances() {

    if (appliances.length === 0) {
        alert("There are no appliances to clear.");
        return;
    }

    if (!confirm("Are you sure you want to remove all saved appliances?")) {
        return;
    }

    appliances = [];
    reportData = null;

    document.getElementById("downloadButton").disabled = true;

    document.getElementById("reportPreview").innerHTML = `
        <div class="empty-report">
            <div class="report-icon">📊</div>
            <h3>No Report Generated</h3>
            <p>Add appliances and click Generate Report to view your energy analysis.</p>
        </div>
    `;

    updateDashboard();
}


// ==========================================
// 5. HTML INPUT SECURITY
// ==========================================

function escapeHTML(value) {

    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}


// ==========================================
// 6. ELECTRICITY BILL CALCULATOR
// ==========================================

function calculateBill() {

    const previousInput = document.getElementById("previous").value;
    const currentInput = document.getElementById("current").value;
    const tariffInput = document.getElementById("tariff").value;

    const previous = Number(previousInput);
    const current = Number(currentInput);
    const tariff = Number(tariffInput);

    if (
        previousInput === "" ||
        currentInput === "" ||
        tariffInput === "" ||
        !Number.isFinite(previous) ||
        !Number.isFinite(current) ||
        !Number.isFinite(tariff) ||
        previous < 0 ||
        current < previous ||
        tariff < 0
    ) {
        alert("Please enter valid meter readings and tariff.");
        return;
    }

    const units = current - previous;
    const bill = units * tariff;

    lastMeterBill = {
        previous,
        current,
        units,
        tariff,
        bill
    };

    document.getElementById("billResult").innerHTML = `
        <strong>Previous Reading:</strong> ${previous} kWh<br>
        <strong>Current Reading:</strong> ${current} kWh<br>
        <strong>Units Consumed:</strong> ${units.toFixed(2)} kWh<br>
        <strong>Rate per Unit:</strong> ₹${tariff.toFixed(2)}<br>
        <strong>Estimated Meter Bill:</strong> ₹${bill.toFixed(2)}<br>
        <small>Basic energy charge only. Actual bills may include additional charges.</small>
    `;

    updateDashboard();
}


// ==========================================
// 7. ELECTRICAL POWER ANALYSIS
// ==========================================

function calculatePower() {

    const voltageInput = document.getElementById("voltage").value;
    const currentInput = document.getElementById("currentValue").value;
    const pfInput = document.getElementById("pf").value;

    const voltage = Number(voltageInput);
    const current = Number(currentInput);
    const pf = Number(pfInput);

    if (
        voltageInput === "" ||
        currentInput === "" ||
        pfInput === "" ||
        !Number.isFinite(voltage) ||
        !Number.isFinite(current) ||
        !Number.isFinite(pf) ||
        voltage <= 0 ||
        current < 0 ||
        pf < 0 ||
        pf > 1
    ) {
        alert("Enter valid voltage, current and power factor.");
        return;
    }

    const apparentPower = voltage * current;
    const activePower = apparentPower * pf;
    const reactivePower = apparentPower * Math.sqrt(1 - pf * pf);

    let status;

    if (pf >= 0.95) {
        status = "High power factor";
    } else if (pf >= 0.85) {
        status = "Moderate power factor";
    } else {
        status = "Low power factor";
    }

    lastPowerAnalysis = {
        voltage,
        current,
        pf,
        apparentPower,
        activePower,
        reactivePower,
        status
    };

    document.getElementById("powerResult").innerHTML = `
        <strong>Voltage:</strong> ${voltage} V<br>
        <strong>Current:</strong> ${current} A<br>
        <strong>Power Factor:</strong> ${pf}<br>
        <strong>Apparent Power:</strong> ${apparentPower.toFixed(2)} VA<br>
        <strong>Active Power:</strong> ${activePower.toFixed(2)} W<br>
        <strong>Reactive Power:</strong> ${reactivePower.toFixed(2)} VAR<br>
        <strong>Power Factor Status:</strong> ${status}
        <br><small>Calculated using a single-phase sinusoidal AC model.</small>
    `;

    saveAppState();
}


// ==========================================
// 8. ENERGY BAR CHART
// ==========================================

function updateChart(dailyEnergy) {

    if (typeof Chart === "undefined") return;

    const canvas = document.getElementById("energyChart");
    if (!canvas) return;

    const values = [
        dailyEnergy,
        dailyEnergy * 7,
        dailyEnergy * 30
    ];

    if (energyChart) {

        energyChart.data.datasets[0].data = values;
        energyChart.update();
        return;
    }

    energyChart = new Chart(canvas, {

        type: "bar",

        data: {
            labels: ["Daily", "Weekly", "Monthly"],

            datasets: [{
                label: "Energy Consumption (kWh)",
                data: values,
                backgroundColor: ["#18a582", "#418bd1", "#e6aa50"],
                borderRadius: 7
            }]
        },

        options: {
            responsive: true,

            scales: {
                y: {
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: "Energy (kWh)"
                    }
                }
            }
        }
    });
}


// ==========================================
// 9. APPLIANCE PIE CHART
// ==========================================

function updateApplianceChart() {

    if (typeof Chart === "undefined") return;

    const canvas = document.getElementById("applianceChart");
    if (!canvas) return;

    const labels = appliances.map(item => item.name);

    const values = appliances.map(item =>
        item.watts * item.quantity * item.hours / 1000
    );

    if (applianceChart) {

        applianceChart.data.labels = labels;
        applianceChart.data.datasets[0].data = values;
        applianceChart.update();
        return;
    }

    applianceChart = new Chart(canvas, {

        type: "pie",

        data: {
            labels: labels,

            datasets: [{
                data: values,

                backgroundColor: [
                    "#18a582",
                    "#418bd1",
                    "#e6aa50",
                    "#9565cf",
                    "#e16d7a",
                    "#58b8bd",
                    "#7586a5",
                    "#c58c54"
                ],

                borderWidth: 2,
                borderColor: "#ffffff"
            }]
        },

        options: {
            responsive: true,

            plugins: {
                legend: {
                    position: "bottom"
                },

                title: {
                    display: true,
                    text: "Daily Energy Consumption (kWh)"
                }
            }
        }
    });
}


// ==========================================
// 10. GENERATE VERSION 5 SMART REPORT
// ==========================================

function generateReport() {

    if (appliances.length === 0) {
        alert("Please add at least one appliance.");
        return;
    }

    const tariff = Number(document.getElementById("tariff").value) || 0;

    let totalLoad = 0;
    let dailyEnergy = 0;

    const applianceDetails = appliances.map(item => {

        const load = item.watts * item.quantity;
        const energy = (load * item.hours) / 1000;

        totalLoad += load;
        dailyEnergy += energy;

        return {
            ...item,
            load,
            energy,
            monthlyEnergy: energy * 30,
            percentage: 0
        };
    });

    applianceDetails.forEach(item => {

        item.percentage = dailyEnergy > 0
            ? (item.energy / dailyEnergy) * 100
            : 0;

    });

    const monthlyEnergy = dailyEnergy * 30;
    const monthlyCost = monthlyEnergy * tariff;

    const highestLoad = [...applianceDetails].sort(
        (a, b) => b.load - a.load
    )[0];

    const highestEnergy = [...applianceDetails].sort(
        (a, b) => b.energy - a.energy
    )[0];

    const savingsPercentage = 10;

    const potentialEnergySavings =
        monthlyEnergy * savingsPercentage / 100;

    const potentialCostSavings =
        monthlyCost * savingsPercentage / 100;

    const recommendations = [];

    if (dailyEnergy <= 0) {

        recommendations.push(
            "All appliances currently have zero operating hours. Enter realistic usage hours to generate energy recommendations."
        );

    } else {

        recommendations.push(
            highestEnergy.name +
            " is your highest energy-consuming appliance, using " +
            highestEnergy.percentage.toFixed(1) +
            "% of daily energy. Reduce unnecessary operating hours where practical."
        );

        applianceDetails.forEach(item => {

            if (item.hours >= 8) {

                recommendations.push(
                    item.name +
                    " operates for " + item.hours +
                    " hours daily. Consider reducing unnecessary usage."
                );

            }

            if (item.load >= 1000) {

                recommendations.push(
                    item.name +
                    " has a connected load of " +
                    item.load.toFixed(0) +
                    " W. Monitor its operating time carefully."
                );

            }

        });

        if (recommendations.length === 1) {

            recommendations.push(
                "Switch off appliances when they are not required and use energy-efficient equipment."
            );

        }

    }

    reportData = {

        date: new Date().toLocaleString(),

        appliances: applianceDetails,

        totalLoad,
        dailyEnergy,
        monthlyEnergy,
        tariff,
        monthlyCost,

        highestLoad,
        highestEnergy,

        savingsPercentage,
        potentialEnergySavings,
        potentialCostSavings,

        recommendations,

        meter: lastMeterBill
            ? { ...lastMeterBill }
            : null,

        power: lastPowerAnalysis
            ? { ...lastPowerAnalysis }
            : null

    };

    displayReport(reportData);

    document.getElementById("downloadButton").disabled = false;
}


// ==========================================
// 11. DISPLAY VERSION 5 REPORT
// ==========================================

function displayReport(data) {

    let rows = "";

    data.appliances.forEach(item => {

        rows += `
            <tr>
                <td>${escapeHTML(item.name)}</td>
                <td>${item.watts} W</td>
                <td>${item.quantity}</td>
                <td>${item.hours}</td>
                <td>${item.energy.toFixed(3)} kWh</td>
                <td>${item.percentage.toFixed(1)}%</td>
            </tr>
        `;

    });

    const meterHTML = data.meter
        ? `
            <div class="report-section">
                <h3>Electricity Meter Analysis</h3>
                <p>Previous reading: ${data.meter.previous} kWh</p>
                <p>Current reading: ${data.meter.current} kWh</p>
                <p>Units consumed: ${data.meter.units.toFixed(2)} kWh</p>
                <p>Basic meter bill: ₹${data.meter.bill.toFixed(2)}</p>
            </div>
        `
        : `
            <div class="report-section">
                <h3>Electricity Meter Analysis</h3>
                <p>Meter readings not entered.</p>
            </div>
        `;

    const powerHTML = data.power
        ? `
            <div class="report-section">
                <h3>Electrical Power Analysis</h3>
                <p>Voltage: ${data.power.voltage} V</p>
                <p>Current: ${data.power.current} A</p>
                <p>Power factor: ${data.power.pf}</p>
                <p>Active power: ${data.power.activePower.toFixed(2)} W</p>
                <p>Apparent power: ${data.power.apparentPower.toFixed(2)} VA</p>
                <p>Reactive power: ${data.power.reactivePower.toFixed(2)} VAR</p>
                <p>Status: ${escapeHTML(data.power.status)}</p>
            </div>
        `
        : `
            <div class="report-section">
                <h3>Electrical Power Analysis</h3>
                <p>Power analysis not performed.</p>
            </div>
        `;

    let recommendationHTML = "";

    data.recommendations.forEach((tip, index) => {

        recommendationHTML += `
            <p style="margin:10px 0; line-height:1.6;">
                <strong>${index + 1}.</strong>
                ${escapeHTML(tip)}
            </p>
        `;

    });

    document.getElementById("reportPreview").innerHTML = `

        <h2>Smart Energy Analysis Report</h2>

        <p>Generated on: ${escapeHTML(data.date)}</p>

        <div class="report-summary">

            <div class="summary-item">
                <span>Total Connected Load</span>
                <strong>${data.totalLoad.toFixed(2)} W</strong>
            </div>

            <div class="summary-item">
                <span>Daily Energy</span>
                <strong>${data.dailyEnergy.toFixed(2)} kWh</strong>
            </div>

            <div class="summary-item">
                <span>Monthly Energy</span>
                <strong>${data.monthlyEnergy.toFixed(2)} kWh</strong>
            </div>

            <div class="summary-item">
                <span>Estimated Monthly Cost</span>
                <strong>₹${data.monthlyCost.toFixed(2)}</strong>
            </div>

        </div>

        <div class="report-section">

            <h3>Appliance Details and Energy Contribution</h3>

            <div class="table-wrap">

                <table class="report-table">

                    <thead>
                        <tr>
                            <th>Appliance</th>
                            <th>Power</th>
                            <th>Quantity</th>
                            <th>Hours</th>
                            <th>Daily Energy</th>
                            <th>Energy Share</th>
                        </tr>
                    </thead>

                    <tbody>${rows}</tbody>

                </table>

            </div>

        </div>

        <div class="report-highlight">

            <strong>Highest Connected Load:</strong>
            ${escapeHTML(data.highestLoad.name)}
            (${data.highestLoad.load.toFixed(2)} W)

            <br>

            <strong>Highest Energy Consumer:</strong>
            ${escapeHTML(data.highestEnergy.name)}
            (${data.highestEnergy.percentage.toFixed(1)}% of daily energy)

        </div>

        <div class="report-section">

            <h3>Monthly Cost Estimation</h3>

            <p>Tariff: ₹${data.tariff.toFixed(2)} per unit</p>

            <p>Monthly energy: ${data.monthlyEnergy.toFixed(2)} kWh</p>

            <p>
                <strong>Estimated monthly cost:
                ₹${data.monthlyCost.toFixed(2)}</strong>
            </p>

        </div>

        <div class="report-section"
             style="background:#edf7f3;padding:18px;border-radius:9px;">

            <h3>Smart Energy Saving Recommendations</h3>

            ${recommendationHTML}

        </div>

        <div class="report-section"
             style="background:#eef4ff;padding:18px;border-radius:9px;">

            <h3>Potential Energy Savings</h3>

            <p>
                Estimated reduction scenario:
                ${data.savingsPercentage}%
            </p>

            <p>
                Potential monthly energy savings:
                <strong>
                ${data.potentialEnergySavings.toFixed(2)} kWh
                </strong>
            </p>

            <p>
                Potential monthly cost savings:
                <strong>
                ₹${data.potentialCostSavings.toFixed(2)}
                </strong>
            </p>

            <small>
                This is an illustrative 10% usage-reduction scenario,
                not a guaranteed saving.
            </small>

        </div>

        ${meterHTML}

        ${powerHTML}

        <p class="report-note">
            This is a software-based educational estimation using
            user-entered appliance ratings, operating hours and tariff.
            It is not a real-time hardware meter or official electricity bill.
        </p>

    `;
}


// ==========================================
// 12. PRINT / SAVE AS PDF
// NO EXTERNAL PDF LIBRARY REQUIRED
// ==========================================

function downloadPDF() {

    if (!reportData) {
        alert("Please generate the report first.");
        return;
    }

    const report = document.getElementById("reportPreview").innerHTML;

    const printWindow = window.open("", "_blank");

    if (!printWindow) {
        alert("Please allow pop-ups for this website and try again.");
        return;
    }

    printWindow.document.open();

    printWindow.document.write(`

        <!DOCTYPE html>

        <html>

        <head>

            <title>Smart Energy Analysis Report</title>

            <meta charset="UTF-8">

            <style>

                * {
                    box-sizing: border-box;
                }

                body {
                    font-family: Arial, sans-serif;
                    padding: 30px;
                    color: #26344a;
                    line-height: 1.6;
                }

                h1, h2, h3 {
                    color: #147e69;
                }

                h2 {
                    font-size: 23px;
                }

                h3 {
                    font-size: 16px;
                    margin-top: 25px;
                }

                p {
                    font-size: 12px;
                    margin: 7px 0;
                }

                .report-summary {
                    display: grid;
                    grid-template-columns: repeat(2, 1fr);
                    gap: 12px;
                    margin: 20px 0;
                }

                .summary-item {
                    background: #edf7f3;
                    padding: 15px;
                    border: 1px solid #d9eee5;
                    border-radius: 7px;
                }

                .summary-item span {
                    display: block;
                    font-size: 11px;
                    color: #65778a;
                }

                .summary-item strong {
                    font-size: 18px;
                    color: #147e69;
                }

                table {
                    width: 100%;
                    border-collapse: collapse;
                    margin-top: 15px;
                }

                th, td {
                    border: 1px solid #dce3ec;
                    padding: 10px;
                    text-align: left;
                    font-size: 11px;
                }

                th {
                    background: #eaf2f7;
                }

                .report-highlight {
                    background: #e9f7f2;
                    padding: 15px;
                    margin-top: 20px;
                    border-radius: 7px;
                    font-size: 12px;
                }

                .report-note {
                    margin-top: 25px;
                    font-size: 10px;
                    color: #64748b;
                }

                .report-section {
                    margin-top: 20px;
                }

                @page {
                    size: A4;
                    margin: 15mm;
                }

                @media print {

                    body {
                        padding: 0;
                    }

                    .summary-item,
                    .report-highlight {
                        print-color-adjust: exact;
                        -webkit-print-color-adjust: exact;
                    }

                    tr {
                        break-inside: avoid;
                    }

                }

            </style>

        </head>

        <body>

            <h1>SMART ENERGY MONITORING SYSTEM</h1>

            <p>Electrical and Electronics Engineering Project</p>

            ${report}

            <hr>

            <p style="text-align:center;">
                Smart Electrical Energy Monitoring and Load Analysis System
            </p>

        </body>

        </html>

    `);

    printWindow.document.close();

    printWindow.onload = function() {

        printWindow.focus();

        printWindow.print();

    };

}


// ==========================================
// 13. INITIALIZE
// ==========================================

restoreSavedInputs();

const tariffField = document.getElementById("tariff");

if (tariffField) {
    tariffField.addEventListener("input", updateDashboard);
}

["previous", "current", "voltage", "currentValue", "pf"].forEach(id => {

    const field = document.getElementById(id);

    if (field) {
        field.addEventListener("input", saveAppState);
    }

});

updateDashboard();