
/* =====================================================
   BIGFUND DEX - ULTRA FAST LIVE PRICE CHART
   Polygon | Ethers.js 5.7.2 | Chart.js
   7 Day History | Instant Cache | Live Event Updates
===================================================== */

const BF_CHART_ADDRESS =
"0x7575F5eE5bF836527BeD015Bfa985aDE3dD11458";

const BF_RPC =
"https://polygon-bor-rpc.publicnode.com";

const BF_CACHE_KEY = "bigfund_price_history_v3";

const BF_HISTORY_DAYS = 7;
const BF_HISTORY_MS =
    BF_HISTORY_DAYS * 86400000;

const BF_HISTORY_BLOCKS = 350000;

const BF_CHUNK_SIZE = 3000;
const BF_CONCURRENCY = 5;

const BF_CACHE_SAVE_DELAY = 2000;
const BF_SYNC_INTERVAL = 60000;

const BF_CHART_ABI = [
    "function usdPrice() view returns(uint256)",
    "event TradePriceSnapshot(uint256 price, uint256 timestamp)"
];


/* =====================================================
   PROVIDER
===================================================== */

const bfChartProvider =
    new ethers.providers.JsonRpcProvider(BF_RPC);

const bfChartContract =
    new ethers.Contract(
        BF_CHART_ADDRESS,
        BF_CHART_ABI,
        bfChartProvider
    );

const BF_EVENT_TOPIC =
    bfChartContract.interface.getEventTopic(
        "TradePriceSnapshot"
    );


/* =====================================================
   STATE
===================================================== */

let bfPriceChart = null;

let bfChartEvents = [];

let bfEventMap = new Map();

let bfChartRange = 604800;

let bfChartStarted = false;

let bfLastScannedBlock = 0;

let bfCurrentPrice = null;

let bfHistoryLoading = false;

let bfCacheSaveTimer = null;

let bfSyncTimer = null;

let bfRenderPending = false;


/* =====================================================
   PRICE FORMAT
===================================================== */

function bfFormatPrice(price) {

    return Number(
        ethers.utils.formatUnits(price, 6)
    );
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

function bfMergeEvents(events) {

    let changed = false;

    for (const item of events) {

        const id = bfEventId(item);

        if (!bfEventMap.has(id)) {

            bfEventMap.set(id, item);

            bfChartEvents.push(item);

            changed = true;
        }
    }

    if (!changed) return false;

    bfChartEvents.sort(
        (a, b) => a.time - b.time
    );

    bfPruneEvents();

    return true;
}


/* =====================================================
   PRUNE OLD EVENTS
===================================================== */

function bfPruneEvents() {

    const cutoff =
        Date.now() - BF_HISTORY_MS;

    bfChartEvents =
        bfChartEvents.filter(
            item => item.time >= cutoff
        );

    bfEventMap = new Map();

    for (const item of bfChartEvents) {

        bfEventMap.set(
            bfEventId(item),
            item
        );
    }
}


/* =====================================================
   LOAD CACHE
===================================================== */

function bfLoadLocalCache() {

    try {

        const saved =
            localStorage.getItem(BF_CACHE_KEY);

        if (!saved) return;

        const cache = JSON.parse(saved);

        if (!Array.isArray(cache.events)) return;

        bfChartEvents = cache.events.filter(item =>

            Number.isFinite(item.time) &&
            Number.isFinite(item.price) &&
            item.txHash &&
            item.logIndex !== undefined

        );

        bfLastScannedBlock =
            Number(cache.lastBlock) || 0;

        bfChartEvents.sort(
            (a, b) => a.time - b.time
        );

        bfPruneEvents();

        console.log(
            "BIGFUND cache loaded:",
            bfChartEvents.length
        );

    } catch (error) {

        console.error(
            "Cache loading error:",
            error
        );
    }
}


/* =====================================================
   SAVE CACHE - DEBOUNCED
===================================================== */

function bfSaveLocalCache() {

    clearTimeout(bfCacheSaveTimer);

    bfCacheSaveTimer = setTimeout(() => {

        try {

            localStorage.setItem(
                BF_CACHE_KEY,

                JSON.stringify({

                    lastBlock:
                        bfLastScannedBlock,

                    events:
                        bfChartEvents

                })
            );

        } catch (error) {

            console.error(
                "Cache save error:",
                error
            );
        }

    }, BF_CACHE_SAVE_DELAY);
}


/* =====================================================
   CHART INITIALIZATION
   ORIGINAL DESIGN PRESERVED
===================================================== */

function bfCreateChart() {

    const canvas =
        document.getElementById("bfPriceChart");
   

    if (!canvas || typeof Chart === "undefined") {

        console.error(
            "Chart canvas or Chart.js missing."
        );

        return;
    }

   // ADD HERE
    canvas.parentElement.style.width = "100%";
    canvas.parentElement.style.position = "relative";
    canvas.style.width = "100%";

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

                backgroundColor:
                    "rgba(217,183,91,0.10)",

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

                            const item =
                                context[0].raw;

                            return new Date(
                                item.time
                            ).toLocaleString();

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

                        color:
                            "rgba(255,255,255,0.07)"

                    },

                    ticks: {

                        color: "#aaa",

                        callback: value =>

                            "$" +
                            Number(value).toFixed(4)

                    }
                }
            }
        }
    });
}


/* =====================================================
   FAST RENDER
===================================================== */

function bfRenderChart() {

    if (!bfPriceChart) return;

    const cutoff =
        Date.now() - bfChartRange * 1000;

    const events = bfChartEvents.filter(
        item => item.time >= cutoff
    );

    const labels = [];

    const points = [];

    for (const item of events) {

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
    }

    bfPriceChart.data.labels = labels;

    bfPriceChart.data.datasets[0].data = points;

    bfPriceChart.update("none");
}


/* =====================================================
   SCHEDULE RENDER
===================================================== */

function bfScheduleRender() {

    if (bfRenderPending) return;

    bfRenderPending = true;

    requestAnimationFrame(() => {

        bfRenderPending = false;

        bfRenderChart();

    });
}


/* =====================================================
   GET LOGS WITH RETRY
===================================================== */

async function bfGetLogsChunk(
    fromBlock,
    toBlock
) {

    for (let attempt = 1; attempt <= 3; attempt++) {

        try {

            return await bfChartProvider.getLogs({

                address: BF_CHART_ADDRESS,

                topics: [BF_EVENT_TOPIC],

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
                setTimeout(resolve, attempt * 500)
            );
        }
    }

    return [];
}


/* =====================================================
   PARSE LOGS
===================================================== */

function bfParseLogs(logs) {

    const events = [];

    for (const log of logs) {

        try {

            const parsed =
                bfChartContract.interface.parseLog(log);

            events.push({

                time:
                    Number(
                        parsed.args.timestamp.toString()
                    ) * 1000,

                price:
                    bfFormatPrice(parsed.args.price),

                txHash:
                    log.transactionHash,

                logIndex:
                    log.logIndex

            });

        } catch (error) {

            console.warn(
                "Invalid chart event:",
                error
            );
        }
    }

    return events;
}


/* =====================================================
   FETCH HISTORY
   PARALLEL CHUNKS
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

        const startBlock = Math.max(

            fromBlock,

            bfLastScannedBlock > 0

                ? bfLastScannedBlock - 100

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

        let changed = false;

        let highestCompletedBlock =
            startBlock - 1;

        // Parallel batch processing.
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

            for (let j = 0; j < results.length; j++) {

                const events =
                    bfParseLogs(results[j]);

                if (bfMergeEvents(events)) {

                    changed = true;
                }

                highestCompletedBlock =
                    chunks[i + j].toBlock;
            }

            // Display newly fetched data immediately.
            if (changed) {

                bfScheduleRender();

                bfSaveLocalCache();

                changed = false;
            }
        }

        bfLastScannedBlock = Math.max(

            bfLastScannedBlock,

            highestCompletedBlock

        );

        bfPruneEvents();

        bfSaveLocalCache();

        bfScheduleRender();

        console.log(
            "BIGFUND history synchronized:",
            bfChartEvents.length,
            "events"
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

        bfCurrentPrice =
            bfFormatPrice(price);

        const element =
            document.getElementById("bfPrice");

        if (element) {

            element.textContent =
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
   LIVE EVENT LISTENER
   UPDATE IMMEDIATELY
===================================================== */

function bfListenPriceUpdates() {

    bfChartContract.removeAllListeners(
        "TradePriceSnapshot"
    );

    bfChartContract.on(

        "TradePriceSnapshot",

        (newPrice, timestamp, event) => {

            const price =
                bfFormatPrice(newPrice);

            const time =
                Number(timestamp.toString()) * 1000;

            bfCurrentPrice = price;

            // Update displayed price immediately.
            const element =
                document.getElementById("bfPrice");

            if (element) {

                element.textContent =
                    "$" + price.toFixed(6);

            }

            const newEvent = {

                time,

                price,

                txHash:
                    event.transactionHash,

                logIndex:
                    event.logIndex

            };

            // Prevent duplicates.
            if (bfMergeEvents([newEvent])) {

                bfScheduleRender();

                bfSaveLocalCache();
            }

            console.log(
                "BIG live price updated:",
                price
            );
        }
    );

}


/* =====================================================
   TIMEFRAME BUTTONS
===================================================== */

function bfBindTimeframes() {

    document.querySelectorAll(".bf-tf")
        .forEach(button => {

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

    const weekButton =
        document.querySelector(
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

async function bfStartPriceChart() {

    if (bfChartStarted) return;

    bfChartStarted = true;

    // 1. Create chart.
    bfCreateChart();

    // 2. Bind timeframe buttons.
    bfBindTimeframes();

    // 3. Load local cache immediately.
    bfLoadLocalCache();

    // 4. Display cached chart immediately.
    bfRenderChart();

    // 5. Start live event listener.
    bfListenPriceUpdates();

    // 6. Load current price.
    bfLoadCurrentPrice();

    // 7. Fetch blockchain history in background.
    bfLoadPriceHistory();

    // 8. Refresh displayed price every 20 seconds.
    setInterval(
        bfLoadCurrentPrice,
        20000
    );

    // 9. Recover missed events periodically.
    bfSyncTimer = setInterval(
        bfLoadPriceHistory,
        BF_SYNC_INTERVAL
    );

    console.log(
        "BIGFUND ultra-fast chart started."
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
