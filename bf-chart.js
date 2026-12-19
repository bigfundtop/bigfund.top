
/* =====================================================
   BIGFUND DEX - FAST LIVE PRICE CHART
   Polygon | Ethers.js 5.7.2 | Chart.js
   1 Week History | LocalStorage | Live Updates
===================================================== */

const BF_CHART_ADDRESS =
"0x7575F5eE5bF836527BeD015Bfa985aDE3dD11458";

const BF_RPC =
"https://polygon-bor-rpc.publicnode.com";

const BF_CACHE_KEY = "bigfund_price_history_v2";

const BF_HISTORY_DAYS = 7;
const BF_HISTORY_MS = BF_HISTORY_DAYS * 24 * 60 * 60 * 1000;

// Approximate Polygon blocks for 7 days.
// Extra buffer is fetched; timestamps filter the exact 7 days.
const BF_HISTORY_BLOCKS = 350000;

const BF_CHUNK_SIZE = 3000;
const BF_CONCURRENCY = 3;

const BF_CHART_ABI = [
    "function usdPrice() view returns(uint256)",
    "event TradePriceSnapshot(uint256 price, uint256 timestamp)"
];


/* =====================================================
   PROVIDER + CONTRACT
===================================================== */

const bfChartProvider = new ethers.providers.JsonRpcProvider(BF_RPC);

const bfChartContract = new ethers.Contract(
    BF_CHART_ADDRESS,
    BF_CHART_ABI,
    bfChartProvider
);

let bfPriceChart = null;
let bfChartEvents = [];

let bfChartRange = 604800;
let bfChartStarted = false;
let bfLastScannedBlock = 0;
let bfCurrentPrice = null;

let bfHistoryLoading = false;


/* =====================================================
   PRICE FORMAT
===================================================== */

function bfFormatPrice(price) {
    return Number(ethers.utils.formatUnits(price, 6));
}


/* =====================================================
   EVENT ID - PREVENT DUPLICATES
===================================================== */

function bfEventId(item) {
    return item.txHash + "_" + item.logIndex;
}


function bfMergeEvents(newEvents) {

    const map = new Map();

    bfChartEvents.forEach(item => {
        map.set(bfEventId(item), item);
    });

    newEvents.forEach(item => {
        map.set(bfEventId(item), item);
    });

    bfChartEvents = Array.from(map.values())
        .sort((a, b) => a.time - b.time);

    bfPruneEvents();
}


/* =====================================================
   KEEP ONLY LAST 7 DAYS
===================================================== */

function bfPruneEvents() {

    const cutoff = Date.now() - BF_HISTORY_MS;

    bfChartEvents = bfChartEvents.filter(
        item => item.time >= cutoff
    );
}


/* =====================================================
   LOCAL STORAGE
===================================================== */

function bfLoadLocalCache() {

    try {

        const saved = localStorage.getItem(BF_CACHE_KEY);

        if (!saved) return;

        const cache = JSON.parse(saved);

        if (!cache || !Array.isArray(cache.events)) return;

        bfChartEvents = cache.events.filter(item =>
            Number.isFinite(item.time) &&
            Number.isFinite(item.price) &&
            item.txHash &&
            item.logIndex !== undefined
        );

        bfLastScannedBlock = Number(cache.lastBlock) || 0;

        bfPruneEvents();

        console.log(
            "BIGFUND cached events:",
            bfChartEvents.length
        );

    } catch (error) {

        console.error("Cache read error:", error);
    }
}


function bfSaveLocalCache() {

    try {

        bfPruneEvents();

        localStorage.setItem(
            BF_CACHE_KEY,
            JSON.stringify({
                lastBlock: bfLastScannedBlock,
                events: bfChartEvents
            })
        );

    } catch (error) {

        console.error("Cache save error:", error);
    }
}


/* =====================================================
   CHART INITIALIZATION
===================================================== */

function bfCreateChart() {

    const canvas = document.getElementById("bfPriceChart");

    if (!canvas || typeof Chart === "undefined") {
        console.error("Chart canvas or Chart.js missing.");
        return;
    }

    if (bfPriceChart) {
        bfPriceChart.destroy();
    }

    bfPriceChart = new Chart(canvas, {

        type: "line",

        data: {
            labels: [],

            datasets: [{
                label: "BIG Price",

                data: [],

                borderColor: "#d9b75b",

                backgroundColor: "rgba(217,183,91,0.10)",

                borderWidth: 2,

                pointRadius: 0,

                pointHoverRadius: 5,

                pointHitRadius: 12,

                tension: 0.15,

                fill: true
            }]
        },

        options: {

            responsive: true,

            maintainAspectRatio: false,

            animation: false,

            normalized: true,

            interaction: {
                intersect: false,
                mode: "index"
            },

            plugins: {

                legend: {
                    display: false
                },

                tooltip: {
                    displayColors: false,

                    callbacks: {
                        title: context => {
                            const item = context[0].raw;
                            return new Date(item.time).toLocaleString();
                        },

                        label: context =>
                            "BIG Price: $" + context.parsed.y.toFixed(6)
                    }
                }
            },

            scales: {

                x: {
                    type: "category",

                    grid: {
                        display: false
                    },

                    ticks: {
                        color: "#999",
                        maxTicksLimit: 7,
                        maxRotation: 0
                    }
                },

                y: {
                    position: "right",

                    grid: {
                        color: "rgba(255,255,255,0.07)"
                    },

                    ticks: {
                        color: "#aaa",

                        callback: value =>
                            "$" + Number(value).toFixed(4)
                    }
                }
            }
        }
    });
}


/* =====================================================
   RENDER CHART
===================================================== */

function bfRenderChart() {

    if (!bfPriceChart) return;

    const cutoff = Date.now() - (bfChartRange * 1000);

    let events = bfChartEvents.filter(
        item => item.time >= cutoff
    );

    events.sort((a, b) => a.time - b.time);

    const labels = events.map(item => {

        const date = new Date(item.time);

        if (bfChartRange <= 3600) {
            return date.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit"
            });
        }

        if (bfChartRange <= 86400) {
            return date.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit"
            });
        }

        return date.toLocaleString([], {
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });
    });

    const points = events.map(item => ({
        x: labels[events.indexOf(item)],
        y: item.price,
        time: item.time
    }));

    bfPriceChart.data.labels = labels;
    bfPriceChart.data.datasets[0].data = points;

    bfPriceChart.update("none");
}


/* =====================================================
   GET LOGS WITH RETRY
===================================================== */

async function bfGetLogsChunk(fromBlock, toBlock) {

    for (let attempt = 1; attempt <= 3; attempt++) {

        try {

            return await bfChartProvider.getLogs({

                address: BF_CHART_ADDRESS,

                topics: [
                    bfChartContract.interface.getEventTopic(
                        "TradePriceSnapshot"
                    )
                ],

                fromBlock,
                toBlock
            });

        } catch (error) {

            console.warn(
                "RPC retry:",
                attempt,
                fromBlock,
                toBlock
            );

            if (attempt === 3) throw error;

            await new Promise(resolve =>
                setTimeout(resolve, attempt * 700)
            );
        }
    }

    return [];
}


/* =====================================================
   FETCH 7 DAY PRICE HISTORY
===================================================== */

async function bfLoadPriceHistory() {

    if (bfHistoryLoading) return;

    bfHistoryLoading = true;

    try {

        const latestBlock =
            await bfChartProvider.getBlockNumber();

        const fromBlock = Math.max(
            0,
            latestBlock - BF_HISTORY_BLOCKS
        );

        // Resume from cached scan position with small overlap.
        const startBlock = Math.max(
            fromBlock,
            bfLastScannedBlock > 0
                ? bfLastScannedBlock - 20
                : fromBlock
        );

        const chunks = [];

        for (
            let start = startBlock;
            start <= latestBlock;
            start += BF_CHUNK_SIZE
        ) {

            chunks.push({
                fromBlock: start,
                toBlock: Math.min(
                    start + BF_CHUNK_SIZE - 1,
                    latestBlock
                )
            });
        }

        const newEvents = [];

        // Fetch a few chunks simultaneously.
        for (
            let i = 0;
            i < chunks.length;
            i += BF_CONCURRENCY
        ) {

            const batch = chunks.slice(
                i,
                i + BF_CONCURRENCY
            );

            const results = await Promise.all(
                batch.map(chunk =>
                    bfGetLogsChunk(
                        chunk.fromBlock,
                        chunk.toBlock
                    )
                )
            );

            results.forEach(logs => {
                logs.forEach(log => {

                    const parsed =
                        bfChartContract.interface.parseLog(log);

                    newEvents.push({

                        time: Number(
                            parsed.args.timestamp.toString()
                        ) * 1000,

                        price: bfFormatPrice(parsed.args.price),

                        txHash: log.transactionHash,

                        logIndex: log.logIndex
                    });
                });
            });
        }

        bfMergeEvents(newEvents);

        bfLastScannedBlock = Math.max(
            bfLastScannedBlock,
            latestBlock
        );

        bfSaveLocalCache();

        bfRenderChart();

        console.log(
            "BIGFUND 7-day history loaded:",
            bfChartEvents.length
        );

    } catch (error) {

        console.error("History loading error:", error);

    } finally {

        bfHistoryLoading = false;
    }
}


/* =====================================================
   CURRENT PRICE
===================================================== */

async function bfLoadCurrentPrice() {

    try {

        const price = await bfChartContract.usdPrice();

        bfCurrentPrice = bfFormatPrice(price);

        const priceElement =
            document.getElementById("bfPrice");

        if (priceElement) {

            priceElement.textContent =
                "$" + bfCurrentPrice.toFixed(6);
        }

        return bfCurrentPrice;

    } catch (error) {

        console.error("Current price error:", error);
    }
}


/* =====================================================
   LIVE PRICE EVENTS
===================================================== */

function bfListenPriceUpdates() {

    bfChartContract.removeAllListeners(
        "TradePriceSnapshot"
    );

    bfChartContract.on(
        "TradePriceSnapshot",

        (newPrice, timestamp, event) => {

            const price = bfFormatPrice(newPrice);

            const time =
                Number(timestamp.toString()) * 1000;

            bfCurrentPrice = price;

            const priceElement =
                document.getElementById("bfPrice");

            if (priceElement) {
                priceElement.textContent =
                    "$" + price.toFixed(6);
            }

            const newEvent = {

                time,

                price,

                txHash: event.transactionHash,

                logIndex: event.logIndex
            };

            const exists = bfChartEvents.some(item =>
                bfEventId(item) === bfEventId(newEvent)
            );

            if (!exists) {

                bfMergeEvents([newEvent]);

                bfSaveLocalCache();

                bfRenderChart();
            }

            console.log("BIG live price:", price);
        }
    );
}


/* =====================================================
   TIMEFRAME BUTTONS
===================================================== */

function bfBindTimeframes() {

    document.querySelectorAll(".bf-tf").forEach(button => {

        button.addEventListener("click", () => {

            document.querySelectorAll(".bf-tf")
                .forEach(btn =>
                    btn.classList.remove("active")
                );

            button.classList.add("active");

            bfChartRange = Number(button.dataset.range);

            bfRenderChart();
        });
    });

    // Set 1W as default active button.
    const weekButton = document.querySelector(
        '.bf-tf[data-range="604800"]'
    );

    if (weekButton) {

        document.querySelectorAll(".bf-tf")
            .forEach(btn => btn.classList.remove("active"));

        weekButton.classList.add("active");
    }
}


/* =====================================================
   START CHART
===================================================== */

async function bfStartPriceChart() {

    if (bfChartStarted) return;

    bfChartStarted = true;

    bfCreateChart();

    bfBindTimeframes();

    // 1. Read cached history immediately.
    bfLoadLocalCache();

    bfRenderChart();

    // 2. Start live listener.
    bfListenPriceUpdates();

    // 3. Load current price.
    bfLoadCurrentPrice();

    // 4. Fetch/update blockchain history in background.
    bfLoadPriceHistory();

    // 5. Refresh current price every 20 seconds.
    setInterval(bfLoadCurrentPrice, 20000);
}


/* =====================================================
   AUTO START
===================================================== */

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        bfStartPriceChart
    );

} else {

    bfStartPriceChart();
}

