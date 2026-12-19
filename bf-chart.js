
/* =====================================================
   BIGFUND DEX - OPTIMIZED LIVE PRICE CHART
   Polygon | Ethers.js 5.7.2 | Chart.js
   7 Day History | LocalStorage | Live Updates
===================================================== */

const BF_CHART_ADDRESS =
"0x7575F5eE5bF836527BeD015Bfa985aDE3dD11458";

const BF_RPC =
"https://polygon-bor-rpc.publicnode.com";

const BF_CACHE_KEY = "bigfund_price_history_v2";

const BF_HISTORY_DAYS = 7;
const BF_HISTORY_MS = BF_HISTORY_DAYS * 86400000;
const BF_HISTORY_BLOCKS = 350000;

const BF_CHUNK_SIZE = 3000;
const BF_CONCURRENCY = 4;

// First load: fetch latest blocks first for quick chart display.
const BF_RECENT_BLOCKS = 6000;

const BF_CHART_ABI = [
    "function usdPrice() view returns(uint256)",
    "event TradePriceSnapshot(uint256 price, uint256 timestamp)"
];


/* =====================================================
   PROVIDER + CONTRACT
===================================================== */

const bfChartProvider =
    new ethers.providers.JsonRpcProvider(BF_RPC);

bfChartProvider.pollingInterval = 5000;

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
let bfPriceRefreshTimer = null;
let bfLiveHandler = null;


/* =====================================================
   PRICE FORMAT
===================================================== */

function bfFormatPrice(price) {
    return Number(ethers.utils.formatUnits(price, 6));
}


/* =====================================================
   EVENT ID
===================================================== */

function bfEventId(item) {
    return item.txHash + "_" + item.logIndex;
}


/* =====================================================
   MERGE EVENTS
===================================================== */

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
   KEEP LAST 7 DAYS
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

        bfLastScannedBlock =
            Number(cache.lastBlock) || 0;

        bfPruneEvents();

        console.log(
            "BIGFUND cache loaded:",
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
   CREATE CHART
===================================================== */

function bfCreateChart() {

    const canvas =
        document.getElementById("bfPriceChart");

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

            normalized: false,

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

                            return new Date(item.time)
                                .toLocaleString();
                        },

                        label: context =>
                            "BIG Price: $" +
                            context.parsed.y.toFixed(6)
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

    const cutoff =
        Date.now() - (bfChartRange * 1000);

    const events = bfChartEvents.filter(
        item => item.time >= cutoff
    );

    const labels = [];
    const points = [];

    events.forEach(item => {

        const date = new Date(item.time);

        let label;

        if (bfChartRange <= 3600) {

            label = date.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit"
            });

        } else if (bfChartRange <= 86400) {

            label = date.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit"
            });

        } else {

            label = date.toLocaleString([], {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit"
            });
        }

        labels.push(label);

        points.push({
            x: label,
            y: item.price,
            time: item.time
        });
    });

    bfPriceChart.data.labels = labels;

    bfPriceChart.data.datasets[0].data = points;

    bfPriceChart.update("none");
}


/* =====================================================
   RPC LOG FETCH WITH RETRY
===================================================== */

async function bfGetLogsChunk(fromBlock, toBlock) {

    const topic =
        bfChartContract.interface.getEventTopic(
            "TradePriceSnapshot"
        );

    for (let attempt = 1; attempt <= 3; attempt++) {

        try {

            return await bfChartProvider.getLogs({

                address: BF_CHART_ADDRESS,

                topics: [topic],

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
   FETCH BLOCK RANGE IN PARALLEL
===================================================== */

async function bfFetchRange(fromBlock, toBlock) {

    if (fromBlock > toBlock) return [];

    const chunks = [];

    for (
        let start = fromBlock;
        start <= toBlock;
        start += BF_CHUNK_SIZE
    ) {

        chunks.push({
            fromBlock: start,
            toBlock: Math.min(
                start + BF_CHUNK_SIZE - 1,
                toBlock
            )
        });
    }

    const allEvents = [];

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

                allEvents.push({

                    time:
                        Number(
                            parsed.args.timestamp.toString()
                        ) * 1000,

                    price:
                        bfFormatPrice(parsed.args.price),

                    txHash: log.transactionHash,

                    logIndex: log.logIndex
                });
            });
        });
    }

    return allEvents;
}


/* =====================================================
   LOAD 7 DAY HISTORY
===================================================== */

async function bfLoadPriceHistory() {

    if (bfHistoryLoading) return;

    bfHistoryLoading = true;

    try {

        const latestBlock =
            await bfChartProvider.getBlockNumber();

        const historyStart = Math.max(
            0,
            latestBlock - BF_HISTORY_BLOCKS
        );

        // Resume cached history with a small overlap.
        const startBlock = Math.max(
            historyStart,
            bfLastScannedBlock > 0
                ? bfLastScannedBlock - 20
                : historyStart
        );

        // First fetch recent blocks.
        const recentStart = Math.max(
            startBlock,
            latestBlock - BF_RECENT_BLOCKS
        );

        const recentEvents = await bfFetchRange(
            recentStart,
            latestBlock
        );

        bfMergeEvents(recentEvents);

        // Show recent chart immediately.
        bfSaveLocalCache();

        bfRenderChart();

        console.log(
            "Recent chart data loaded:",
            recentEvents.length
        );

        // Then fetch older 7-day history in background.
        if (startBlock < recentStart) {

            const olderEvents = await bfFetchRange(
                startBlock,
                recentStart - 1
            );

            bfMergeEvents(olderEvents);

            console.log(
                "Older history loaded:",
                olderEvents.length
            );
        }

        // Mark scan complete only after successful fetch.
        bfLastScannedBlock = Math.max(
            bfLastScannedBlock,
            latestBlock
        );

        bfSaveLocalCache();

        bfRenderChart();

        console.log(
            "BIGFUND 7-day history complete:",
            bfChartEvents.length
        );

    } catch (error) {

        console.error(
            "History loading error:",
            error
        );

    } finally {

        bfHistoryLoading = false;
    }
}


/* =====================================================
   CURRENT PRICE
===================================================== */

async function bfLoadCurrentPrice() {

    try {

        const price =
            await bfChartContract.usdPrice();

        bfCurrentPrice = bfFormatPrice(price);

        const priceElement =
            document.getElementById("bfPrice");

        if (priceElement) {

            priceElement.textContent =
                "$" + bfCurrentPrice.toFixed(6);
        }

        return bfCurrentPrice;

    } catch (error) {

        console.error(
            "Current price error:",
            error
        );
    }
}


/* =====================================================
   LIVE PRICE LISTENER
===================================================== */

function bfListenPriceUpdates() {

    if (bfLiveHandler) {

        bfChartContract.off(
            "TradePriceSnapshot",
            bfLiveHandler
        );
    }

    bfLiveHandler = (newPrice, timestamp, event) => {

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
    };

    bfChartContract.on(
        "TradePriceSnapshot",
        bfLiveHandler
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

            bfChartRange =
                Number(button.dataset.range);

            bfRenderChart();
        });
    });

    const weekButton = document.querySelector(
        '.bf-tf[data-range="604800"]'
    );

    if (weekButton) {

        document.querySelectorAll(".bf-tf")
            .forEach(btn =>
                btn.classList.remove("active")
            );

        weekButton.classList.add("active");
    }
}


/* =====================================================
   START CHART
===================================================== */

function bfStartPriceChart() {

    if (bfChartStarted) return;

    bfChartStarted = true;

    // 1. Create chart.
    bfCreateChart();

    // 2. Bind timeframe buttons.
    bfBindTimeframes();

    // 3. Load cache and display immediately.
    bfLoadLocalCache();

    bfRenderChart();

    // 4. Start live price listener.
    bfListenPriceUpdates();

    // 5. Load current price independently.
    bfLoadCurrentPrice();

    // 6. Fetch recent and older history.
    bfLoadPriceHistory();

    // 7. Refresh current price every 20 seconds.
    bfPriceRefreshTimer = setInterval(
        bfLoadCurrentPrice,
        20000
    );
}


/* =====================================================
   AUTO START
===================================================== */

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        bfStartPriceChart,
        { once: true }
    );

} else {

    bfStartPriceChart();
}
