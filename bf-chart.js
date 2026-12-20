
/* ============================================
   BIGFUND DEX - LIVE PRICE CHART
   Polygon Network
   Ethers.js 5.7.2
   Chart.js
============================================ */

const BF_CHART_ADDRESS =
"0x7575F5eE5bF836527BeD015Bfa985aDE3dD11458";

const BF_CHART_ABI = [
    "function usdPrice() view returns(uint256)",
    "event PriceUpdated(uint256 oldPrice, uint256 newPrice)"
];

const bfChartProvider = new ethers.providers.JsonRpcProvider(
    "https://polygon-bor-rpc.publicnode.com"
);

const bfChartContract = new ethers.Contract(
    BF_CHART_ADDRESS,
    BF_CHART_ABI,
    bfChartProvider
);

let bfPriceChart = null;
let bfChartEvents = [];
let bfChartRange = 86400;
let bfChartStarted = false;

const bfBlockCache = {};


/* ============================================
   BLOCK TIMESTAMP
============================================ */

async function bfGetBlockTime(blockNumber) {

    if (!bfBlockCache[blockNumber]) {

        bfBlockCache[blockNumber] =
            bfChartProvider.getBlock(blockNumber)
                .then(block => block.timestamp * 1000);
    }

    return bfBlockCache[blockNumber];
}


/* ============================================
   FORMAT PRICE
============================================ */

function bfFormatPrice(price) {

    return Number(
        ethers.utils.formatUnits(price, 6)
    );
}


/* ============================================
   CHART INITIALIZATION
============================================ */

function bfCreateChart() {

    const canvas = document.getElementById("bfPriceChart");

    if (!canvas || typeof Chart === "undefined") {
        console.error("Chart canvas or Chart.js missing.");
        return;
    }

    bfPriceChart = new Chart(canvas, {

        type: "line",

        data: {
            labels: [],

            datasets: [{
                label: "BIG Price",

                data: [],

                borderColor: "#d9b75b",

                backgroundColor: "rgba(217,183,91,0.12)",

                borderWidth: 2,

                pointRadius: 2,

                pointHoverRadius: 5,

                tension: 0.25,

                fill: true
            }]
        },

        options: {
             layout: {
                 padding: {
                     left: 0,
                     right: 0
                 }
             },

            responsive: true,

            maintainAspectRatio: false,

            animation: false,

            interaction: {
                intersect: false,
                mode: "index"
            },

            plugins: {

                legend: {
                    display: false
                },

                tooltip: {
                    callbacks: {
                        label: context =>
                            "$" + context.parsed.y.toFixed(6)
                    }
                }
            },

            scales: {

                x: {
                   offset: false,
                    grid: {
                        display: false
                    },

                    ticks: {
                        color: "#999",
                        maxTicksLimit: 6,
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


/* ============================================
   UPDATE CHART
============================================ */

function bfRenderChart() {

    if (!bfPriceChart) return;

    const now = Date.now();

    const cutoff = now - (bfChartRange * 1000);

    let events = bfChartEvents
        .filter(item => item.time >= cutoff)
        .sort((a, b) => a.time - b.time);

    // Show current price if no recent price event
    if (events.length === 0 && bfChartEvents.length > 0) {

        const latest = bfChartEvents[
            bfChartEvents.length - 1
        ];

        events = [{
            time: now,
            price: latest.price
        }];
    }

    const labels = events.map(item => {

        const date = new Date(item.time);

        return date.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit"
        });
    });

    const prices = events.map(item => item.price);

    bfPriceChart.data.labels = labels;

    bfPriceChart.data.datasets[0].data = prices;

    bfPriceChart.update("none");
}


/* ============================================
   READ PRICE UPDATE EVENTS
============================================ */

async function bfLoadPriceHistory() {

    try {

        const latestBlock =
            await bfChartProvider.getBlockNumber();

        // Last approximately 24 hours on Polygon
        const fromBlock = Math.max(
            0,
            latestBlock - 43200
        );

        const filter =
            bfChartContract.filters.PriceUpdated();

        const events = [];

        // Read logs in smaller chunks
        for (
            let start = fromBlock;
            start <= latestBlock;
            start += 3000
        ) {

            const end = Math.min(
                start + 2999,
                latestBlock
            );

            const logs = await bfChartProvider.getLogs({

                address: BF_CHART_ADDRESS,

                topics: filter.topics,

                fromBlock: start,

                toBlock: end
            });

            events.push(...logs);
        }

        // Get block timestamps
        const blockNumbers = [
            ...new Set(events.map(log => log.blockNumber))
        ];

        const timestamps = {};

        for (let i = 0; i < blockNumbers.length; i += 20) {

            const batch = blockNumbers.slice(i, i + 20);

            const results = await Promise.all(
                batch.map(async block => ({
                    block,
                    time: await bfGetBlockTime(block)
                }))
            );

            results.forEach(item => {
                timestamps[item.block] = item.time;
            });
        }

        bfChartEvents = events.map(log => {

            const parsed = bfChartContract.interface.parseLog(log);

            return {
                time: timestamps[log.blockNumber],
                price: bfFormatPrice(parsed.args.newPrice)
            };

        }).sort((a, b) => a.time - b.time);

        bfRenderChart();

        console.log(
            "BIGFUND price events loaded:",
            bfChartEvents.length
        );

    } catch (error) {

        console.error("Price history error:", error);
    }
}


/* ============================================
   CURRENT PRICE
============================================ */

async function bfLoadCurrentPrice() {

    try {

        const price = await bfChartContract.usdPrice();

        const formatted = bfFormatPrice(price);

        const priceElement = document.getElementById("bfPrice");

        if (priceElement) {
            priceElement.textContent =
                "$" + formatted.toFixed(6);
        }

        return formatted;

    } catch (error) {

        console.error("Current price error:", error);
    }
}


/* ============================================
   LIVE PRICE UPDATE EVENT
============================================ */

function bfListenPriceUpdates() {

    bfChartContract.on(
        "PriceUpdated",

        async (oldPrice, newPrice, event) => {

            try {

                const timestamp =
                    await bfGetBlockTime(event.blockNumber);

                const price = bfFormatPrice(newPrice);

                // Update live price
                const priceElement =
                    document.getElementById("bfPrice");

                if (priceElement) {
                    priceElement.textContent =
                        "$" + price.toFixed(6);
                }

                // Avoid duplicate events
                const exists = bfChartEvents.some(item =>
                    item.txHash === event.transactionHash &&
                    item.logIndex === event.logIndex
                );

                if (!exists) {

                    bfChartEvents.push({

                        time: timestamp,

                        price: price,

                        txHash: event.transactionHash,

                        logIndex: event.logIndex
                    });

                    bfRenderChart();
                }

                console.log(
                    "BIG Price Updated:",
                    price
                );

            } catch (error) {

                console.error("Live price event:", error);
            }
        }
    );
}


/* ============================================
   TIMEFRAME BUTTONS
============================================ */

function bfBindTimeframes() {

    document.querySelectorAll(".bf-tf").forEach(button => {

        button.addEventListener("click", () => {

            document.querySelectorAll(".bf-tf")
                .forEach(btn => btn.classList.remove("active"));

            button.classList.add("active");

            bfChartRange = Number(button.dataset.range);

            bfRenderChart();
        });
    });
}


/* ============================================
   START
============================================ */

async function bfStartPriceChart() {

    if (bfChartStarted) return;

    bfChartStarted = true;

    bfCreateChart();

    bfBindTimeframes();

    await bfLoadCurrentPrice();

    // Listen for new events
    bfListenPriceUpdates();

    // Load historical events
    await bfLoadPriceHistory();

    // Refresh current price periodically
    setInterval(bfLoadCurrentPrice, 20000);
}


if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        bfStartPriceChart
    );

} else {

    bfStartPriceChart();
}








/* ============================================
   BIGFUND CHART - FAST CACHE
============================================ */

/* ============================================
   BIGFUND - ULTRA FAST INSTANT CHART CACHE
   First Visit: Fetch → Display → Save
   Next Visit: Cache Display → Fresh Fetch → Update
============================================ */

(function () {

    const KEY = "bf_price_chart_cache_v1";

    // Default 1 Day
    bfChartRange = 86400;

    // Save latest chart data
    function bfSaveInstantCache() {
        try {
            const data = bfChartEvents.filter(item =>
                item &&
                Number.isFinite(Number(item.time)) &&
                Number.isFinite(Number(item.price))
            );

            localStorage.setItem(KEY, JSON.stringify(data));

        } catch (e) {
            console.warn("Cache save error:", e);
        }
    }

    // Restore cache immediately after chart initialization
    const originalCreate = bfCreateChart;

    bfCreateChart = function () {

        originalCreate();

        try {
            const cached = localStorage.getItem(KEY);

            if (cached) {
                const data = JSON.parse(cached);

                if (Array.isArray(data) && data.length > 0) {

                    bfChartEvents = data;

                    // Show saved chart immediately
                    bfRenderChart();

                    console.log("⚡ Instant chart loaded from cache");
                }
            }

        } catch (e) {
            console.warn("Cache restore error:", e);
        }
    };

    // Fetch fresh blockchain history in background
    const originalLoad = bfLoadPriceHistory;

    bfLoadPriceHistory = async function () {

        try {
            await originalLoad();

            // Save newly fetched history
            bfSaveInstantCache();

            console.log("✅ Fresh chart history updated and saved");

        } catch (e) {
            console.warn("History refresh error:", e);
        }
    };

    // Save every live price update too
    const originalRender = bfRenderChart;

    bfRenderChart = function () {

        originalRender();

        bfSaveInstantCache();
    };

})();
