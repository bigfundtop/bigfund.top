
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
let bfChartRange = 900;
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
   BIGFUND - SEPARATE 7 DAY HISTORY
   LocalStorage Cache + On-Demand Fetch
   Add after existing chart JS
============================================ */

(function () {

    const BF7D_CACHE_KEY = "bigfund_7day_chart_cache_v1";
    const BF7D_RANGE = 604800;
    const BF7D_BLOCKS = 302400;
    const BF7D_CHUNK = 5000;
    const BF7D_WORKERS = 3;

    let bf7dLoading = false;

    // Separate event interface
    const bf7dSnapshotInterface = new ethers.utils.Interface([
        "event TradePriceSnapshot(uint256 price,uint256 timestamp)"
    ]);

    const bf7dSnapshotTopic =
        bf7dSnapshotInterface.getEventTopic("TradePriceSnapshot");


    /* ---------- ADD 7D BUTTON ---------- */

    function bf7dAddButton() {

        const container =
            document.querySelector(".bf-timeframes");

        if (!container || document.getElementById("bf7dButton")) return;

        const button = document.createElement("button");

        button.type = "button";
        button.id = "bf7dButton";
        button.className = "bf-tf";
        button.dataset.range = BF7D_RANGE;
        button.textContent = "1W";

        container.appendChild(button);

        button.addEventListener("click", function () {

            document.querySelectorAll(".bf-tf").forEach(btn => {
                btn.classList.remove("active");
            });

            button.classList.add("active");

            bfChartRange = BF7D_RANGE;

            bf7dLoadHistory();
        });
    }


    /* ---------- READ LOCAL CACHE ---------- */

    function bf7dReadCache() {

        try {

            const saved = localStorage.getItem(BF7D_CACHE_KEY);

            if (!saved) return [];

            const data = JSON.parse(saved);

            if (!Array.isArray(data)) return [];

            return data;

        } catch (error) {

            console.warn("7D cache read error:", error);

            return [];
        }
    }


    /* ---------- SAVE LOCAL CACHE ---------- */

    function bf7dSaveCache(events) {

        try {

            const cutoff = Date.now() - BF7D_RANGE * 1000;

            const clean = events
                .filter(item => item.time >= cutoff)
                .sort((a, b) => a.time - b.time);

            localStorage.setItem(
                BF7D_CACHE_KEY,
                JSON.stringify(clean)
            );

        } catch (error) {

            console.warn("7D cache save error:", error);
        }
    }


    /* ---------- MERGE CHART DATA ---------- */

    function bf7dMergeEvents(events) {

        const map = new Map();

        [...bfChartEvents, ...events].forEach(item => {

            const key = item.txHash && item.logIndex !== undefined
                ? item.txHash + "_" + item.logIndex
                : item.time + "_" + item.price;

            map.set(key, item);
        });

        bfChartEvents = Array.from(map.values())
            .sort((a, b) => a.time - b.time);

        bfRenderChart();
    }


    /* ---------- SAFE LOG FETCH ---------- */

    async function bf7dGetLogs(fromBlock, toBlock, topic) {

        try {

            return await bfChartProvider.getLogs({
                address: BF_CHART_ADDRESS,
                topics: [topic],
                fromBlock,
                toBlock
            });

        } catch (error) {

            if (fromBlock >= toBlock) throw error;

            const middle = Math.floor(
                (fromBlock + toBlock) / 2
            );

            const first = await bf7dGetLogs(
                fromBlock,
                middle,
                topic
            );

            const second = await bf7dGetLogs(
                middle + 1,
                toBlock,
                topic
            );

            return [...first, ...second];
        }
    }


    /* ---------- PARALLEL BLOCK SCAN ---------- */

    async function bf7dScanLogs(fromBlock, latestBlock, topic) {

        const ranges = [];

        for (
            let start = fromBlock;
            start <= latestBlock;
            start += BF7D_CHUNK
        ) {

            ranges.push({
                from: start,
                to: Math.min(
                    start + BF7D_CHUNK - 1,
                    latestBlock
                )
            });
        }

        const results = new Array(ranges.length);

        let nextIndex = 0;

        async function worker() {

            while (nextIndex < ranges.length) {

                const index = nextIndex++;

                const range = ranges[index];

                results[index] = await bf7dGetLogs(
                    range.from,
                    range.to,
                    topic
                );
            }
        }

        await Promise.all(
            Array.from(
                { length: Math.min(BF7D_WORKERS, ranges.length) },
                () => worker()
            )
        );

        return results.flat();
    }


    /* ---------- FALLBACK TIMESTAMPS ---------- */

    async function bf7dGetBlockTimes(logs) {

        const blocks = [
            ...new Set(logs.map(log => log.blockNumber))
        ];

        const times = {};

        let index = 0;

        async function worker() {

            while (index < blocks.length) {

                const blockNumber = blocks[index++];

                times[blockNumber] =
                    await bfGetBlockTime(blockNumber);
            }
        }

        await Promise.all(
            Array.from(
                { length: Math.min(8, blocks.length) },
                () => worker()
            )
        );

        return times;
    }


    /* ---------- LOAD 7 DAY HISTORY ---------- */

    async function bf7dLoadHistory() {

        if (bf7dLoading) return;

        bf7dLoading = true;

        // Display cache immediately
        const cached = bf7dReadCache();

        if (cached.length) {
            bf7dMergeEvents(cached);
            console.log("7D chart loaded from cache:", cached.length);
        }

        try {

            const latestBlock =
                await bfChartProvider.getBlockNumber();

            const fromBlock = Math.max(
                0,
                latestBlock - BF7D_BLOCKS
            );

            // First try efficient snapshot event
            let logs = await bf7dScanLogs(
                fromBlock,
                latestBlock,
                bf7dSnapshotTopic
            );

            let freshEvents = [];

            if (logs.length > 0) {

                freshEvents = logs.map(log => {

                    const parsed =
                        bf7dSnapshotInterface.parseLog(log);

                    return {
                        time: Number(parsed.args.timestamp) * 1000,
                        price: bfFormatPrice(parsed.args.price),
                        txHash: log.transactionHash,
                        logIndex: log.logIndex
                    };
                });

            } else {

                // Fallback for contracts without snapshot events
                const filter =
                    bfChartContract.filters.PriceUpdated();

                logs = await bf7dScanLogs(
                    fromBlock,
                    latestBlock,
                    filter.topics[0]
                );

                const timestamps =
                    await bf7dGetBlockTimes(logs);

                freshEvents = logs.map(log => {

                    const parsed =
                        bfChartContract.interface.parseLog(log);

                    return {
                        time: timestamps[log.blockNumber],
                        price: bfFormatPrice(parsed.args.newPrice),
                        txHash: log.transactionHash,
                        logIndex: log.logIndex
                    };
                });
            }

            // Save latest 7-day history
            const merged = new Map();

            [...cached, ...freshEvents].forEach(item => {

                const key = item.txHash && item.logIndex !== undefined
                    ? item.txHash + "_" + item.logIndex
                    : item.time + "_" + item.price;

                merged.set(key, item);
            });

            const allEvents = Array.from(merged.values())
                .filter(item =>
                    item.time >= Date.now() - BF7D_RANGE * 1000
                )
                .sort((a, b) => a.time - b.time);

            bf7dSaveCache(allEvents);

            bf7dMergeEvents(allEvents);

            console.log(
                "7D history fetched:",
                freshEvents.length,
                "events"
            );

        } catch (error) {

            console.error("7D history fetch error:", error);

        } finally {

            bf7dLoading = false;
        }
    }


    /* ---------- INITIALIZE ---------- */

    function bf7dInit() {

        bf7dAddButton();

    }

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            bf7dInit
        );

    } else {

        bf7dInit();
    }

})();
