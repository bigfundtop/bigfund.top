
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

            
       /* ============================================
   BIGFUND - FAST 7 DAY PRICE CHART
   TradePriceSnapshot Only
   LocalStorage + Incremental Fetch
============================================ */

(function () {

    const CACHE_KEY = "bigfund_7day_v2";
    const RANGE = 604800;
    const BLOCKS_7D = 302400;
    const CHUNK = 5000;
    const WORKERS = 3;

    let loading = false;
    const seen = new Set();

    const snapshotABI = [
        "event TradePriceSnapshot(uint256 price,uint256 timestamp)"
    ];

    const snapshotContract = new ethers.Contract(
        BF_CHART_ADDRESS,
        snapshotABI,
        bfChartProvider
    );

    const snapshotTopic =
        snapshotContract.interface.getEventTopic(
            "TradePriceSnapshot"
        );


    /* ---------- CACHE ---------- */

    function readCache() {

        try {
            return JSON.parse(
                localStorage.getItem(CACHE_KEY)
            ) || null;

        } catch (e) {
            return null;
        }
    }


    function saveCache(data) {

        try {
            localStorage.setItem(
                CACHE_KEY,
                JSON.stringify(data)
            );
        } catch (e) {
            console.warn("7D cache save error:", e);
        }
    }


    /* ---------- ADD 1W BUTTON ---------- */

    function addButton() {

        const container =
            document.querySelector(".bf-timeframes");

        if (!container) return;

        let button = document.getElementById("bf7dButton");

        if (!button) {

            button = document.createElement("button");

            button.id = "bf7dButton";
            button.type = "button";
            button.className = "bf-tf";
            button.textContent = "1W";
            button.dataset.range = RANGE;

            container.appendChild(button);
        }

        button.addEventListener("click", function () {

            document.querySelectorAll(".bf-tf").forEach(btn => {
                btn.classList.remove("active");
            });

            button.classList.add("active");

            bfChartRange = RANGE;

            bfRenderChart();
            loadHistory();
        });
    }


    /* ---------- ADD EVENT ---------- */

    function addEvents(events) {

        events.forEach(item => {

            const key = item.txHash + "_" + item.logIndex;

            if (seen.has(key)) return;

            seen.add(key);

            bfChartEvents.push(item);
        });

        bfChartEvents.sort((a, b) => a.time - b.time);
    }


    /* ---------- SAFE LOG FETCH ---------- */

    async function getLogs(from, to) {

        try {

            return await bfChartProvider.getLogs({
                address: BF_CHART_ADDRESS,
                topics: [snapshotTopic],
                fromBlock: from,
                toBlock: to
            });

        } catch (error) {

            if (from >= to) throw error;

            const middle = Math.floor((from + to) / 2);

            const first = await getLogs(from, middle);
            const second = await getLogs(middle + 1, to);

            return [...first, ...second];
        }
    }


    /* ---------- PARALLEL SCAN ---------- */

    async function scanLogs(from, to) {

        const ranges = [];

        for (let start = from; start <= to; start += CHUNK) {

            ranges.push({
                from: start,
                to: Math.min(start + CHUNK - 1, to)
            });
        }

        const results = new Array(ranges.length);

        let index = 0;

        async function worker() {

            while (index < ranges.length) {

                const i = index++;

                results[i] = await getLogs(
                    ranges[i].from,
                    ranges[i].to
                );
            }
        }

        await Promise.all(
            Array.from(
                { length: Math.min(WORKERS, ranges.length) },
                () => worker()
            )
        );

        return results.flat();
    }


    /* ---------- LOAD 7 DAY HISTORY ---------- */

    async function loadHistory() {

        if (loading) return;

        loading = true;

        try {

            const latestBlock =
                await bfChartProvider.getBlockNumber();

            const startBlock = Math.max(
                0,
                latestBlock - BLOCKS_7D
            );

            const cache = readCache();

            // Use cache if available
            if (cache && Array.isArray(cache.events)) {

                bfChartEvents = [];

                seen.clear();

                addEvents(cache.events);

                bfRenderChart();
            }

            // Fetch only missing blocks when possible
            let fromBlock = startBlock;

            if (
                cache &&
                Number.isFinite(cache.lastBlock) &&
                cache.lastBlock >= startBlock &&
                cache.lastBlock < latestBlock
            ) {
                fromBlock = cache.lastBlock + 1;
            }

            if (fromBlock > latestBlock) {
                return;
            }

            const logs = await scanLogs(
                fromBlock,
                latestBlock
            );

            const freshEvents = logs.map(log => {

                const parsed =
                    snapshotContract.interface.parseLog(log);

                return {
                    time: parsed.args.timestamp.toNumber() * 1000,
                    price: bfFormatPrice(parsed.args.price),
                    txHash: log.transactionHash,
                    logIndex: log.logIndex
                };
            });

            addEvents(freshEvents);

            // Keep only last 7 days
            const cutoff = Date.now() - RANGE * 1000;

            bfChartEvents = bfChartEvents.filter(
                item => item.time >= cutoff
            );

            bfRenderChart();

            saveCache({
                events: bfChartEvents,
                lastBlock: latestBlock
            });

            console.log(
                "7D history loaded:",
                bfChartEvents.length
            );

        } catch (error) {

            console.error("7D chart error:", error);

        } finally {

            loading = false;
        }
    }


    /* ---------- LIVE SNAPSHOT ---------- */

    snapshotContract.on(
        "TradePriceSnapshot",
        (priceValue, timestamp, event) => {

            const price = bfFormatPrice(priceValue);

            const item = {
                time: timestamp.toNumber() * 1000,
                price: price,
                txHash: event.transactionHash,
                logIndex: event.logIndex
            };

            addEvents([item]);

            const priceElement =
                document.getElementById("bfPrice");

            if (priceElement) {
                priceElement.textContent =
                    "$" + price.toFixed(6);
            }

            bfRenderChart();

            const cache = readCache() || {};

            saveCache({
                events: bfChartEvents,
                lastBlock: Math.max(
                    cache.lastBlock || 0,
                    event.blockNumber
                )
            });
        }
    );


    /* ---------- START ---------- */

    function init() {

        bfChartRange = RANGE;

        addButton();

        const button = document.getElementById("bf7dButton");

        if (button) {
            document.querySelectorAll(".bf-tf").forEach(btn => {
                btn.classList.remove("active");
            });

            button.classList.add("active");
        }

        // Show cached chart immediately
        const cache = readCache();

        if (cache && Array.isArray(cache.events)) {

            bfChartEvents = [];

            seen.clear();

            addEvents(cache.events);

            bfRenderChart();
        }

        loadHistory();
    }


    if (document.readyState === "loading") {

        document.addEventListener("DOMContentLoaded", init);

    } else {

        init();
    }

})();                 
