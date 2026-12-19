// ========================== VARIABLES ==========================
let provider;
let signer;
let contract;
let usdt;
let user;
let bigToken;
let txFinished = false;
let epochDurationFromContract = 0;
let epochStartFromContract = 0;
let timerStarted = false;
let leaderboard = [];
let usernameContract;

// BIGFUNDToken deployed contract address
const bigTokenAddress = "0x34D903aaC74bfce52B6E39C1F14179ed440fA170";


const usernameContractAddress =
    "0x1cAe50821fEEd59f4c0a2C45cB010E859Cbdb5B9";

const usernameABI = [
    "function getUsername(address) view returns(string)",
    "function hasUsername(address) view returns(bool)",
    "function setUsername(string)",
    "function editUsername(string)"
];

// Replace with your NEW deployed BigFund rewards contract address.
const contractAddress = "0x42Ff24E9cCE3Fe34E45494f407109515237b2A6B";

const usdtAddress =
    "0xc2132D05D31c914a87C6611C10748AEb04B58e8F";

const abi = [
    "function currentEpoch() view returns(uint256)",
    "function epochStart() view returns(uint256)",
    "function getEpochDuration() view returns(uint256)",
    "function epochDuration() view returns(uint256)",

    "function pendingReward(address) view returns(uint256)",
    "function rewardPoolUSDT() view returns(uint256)",
    "function getLastEpochRewardSnapshot() view returns(uint256)",

    "function users(address) view returns(address,uint8,uint256,uint256,uint256,uint256)",
    "function register(address)",

    "function joinLevel1()",
    "function joinLevel2()",
    "function joinLevel3()",
    "function joinLevel4()",
    "function joinLevel5()",
    "function joinLevel6()",
    "function joinLevel7()",
    "function joinLevel8()",
    "function joinLevel9()",
    "function joinLevel10()",

    "function claimReward()",
    "function levelPriceUSD(uint8) view returns(uint256)",
    "function downlineCount(address) view returns(uint256)",
    "function epochTotalWeight() view returns(uint256)",
    "function totalWeight() view returns(uint256)",

    "function getIncomeBalanceUSDT(address) view returns(uint256)",
    "function getTotalEarnedUSDT(address) view returns(uint256)",
    "function withdrawIncome()",
    "function isRegistered(address) view returns(bool)",
    "function getUserID(address) view returns(uint256)",
    "function getUserJoinEpoch(address) view returns(uint256)",
    "function getUserLastClaimEpoch(address) view returns(uint256)",
    "function getTotalInvestedUSDT(address) view returns(uint256)",
    
    "function currentMonthlyEpoch() view returns(uint256)",
    "function getMonthlyEpochStatus() view returns(bool,uint256)",
    "function pendingMonthlyRoyalty(address) view returns(uint256)",
    "function getLastMonthlyRewardSnapshot() view returns(uint256)",
    "function claimMonthlyRoyalty()",
    "function monthlyRewardPoolUSDT() view returns(uint256)",
    "function getTotalRoyaltyEarnedUSDT(address) view returns(uint256)",

    "event Registered(address indexed user,address indexed referrer)",
    "event LevelJoined(address indexed user,uint8 level,uint256 usdtAmount)",
    "event RewardClaimed(address indexed user,uint256 usdtReward,uint256 epoch,uint256 blockNumber)",
    "event IncomeWithdrawn(address indexed user,uint256 gross,uint256 tax,uint256 net)",
    
    
    // ===== BIGFUND POOL READ FUNCTIONS =====
    "function bigFundPoolUSDT() view returns(uint256)",
    "function bigFundRewardSnapshotUSDT() view returns(uint256)",
    "function currentBigFundEpoch() view returns(uint256)",
    "function getBigFundEpochStatus() view returns(bool,uint256)",
    "function getBigFundHolderStatus(address) view returns(bool)",
    "function getBigFundHolderID(address) view returns(uint256)",
    "function getBigFundHolderWeight(address) view returns(uint256)",
    "function getTotalBigFundWeight() view returns(uint256)",
    "function pendingBigFundReward(address) view returns(uint256)",
    "function isEligibleForBigFundHolder(address) view returns(bool)",

    // ===== BIGFUND POOL TRANSACTIONS =====
    "function joinBigFundPool()",
    "function claimBigFundPool()"

];

const usdtABI = [
    "function approve(address,uint256) returns(bool)"
];


const bigTokenABI = [
    "function claimLevelReward()",
    "function availableForClaim(address) view returns(uint256)",
    "function stakedCoins(address) view returns(uint256)",
    "function levelRewardMintingEnabled() view returns(bool)",
    "function balanceOf(address) view returns(uint256)"
];


// ========================== HELPERS ==========================
function formatUSDT(value) {
    return Number(
        ethers.utils.formatUnits(value, 6)
    ).toFixed(4);
}

// ✅ NEW
function formatTime(ts){
  return new Date(ts * 1000).toLocaleString();
}

// ========================== CONNECT WALLET ==========================
async function connectWallet() {
  try {
    if (!window.ethereum) {
      alert("MetaMask not found!");
      return;
    }

    await window.ethereum.request({ method: 'eth_requestAccounts' });

    provider = new ethers.providers.Web3Provider(window.ethereum);
    signer = provider.getSigner();
    user = await signer.getAddress();
    
    
    //======referral=========
    document.getElementById("refLink").value =
      window.location.href.split("?")[0] + "?ref=" + user;
    
    contract = new ethers.Contract(contractAddress, abi, signer);  
    usdt = new ethers.Contract(usdtAddress, usdtABI, signer);
      
    bigToken = new ethers.Contract(
       bigTokenAddress,
       bigTokenABI,
       signer
    );

    //======leaderboard=========//
    usernameContract = new ethers.Contract(
    usernameContractAddress,
    usernameABI,
    signer
    );
     
    await updateWalletDisplay(); 

    const id = await contract.getUserID(user);

    document.getElementById("userIdBadge").innerText =
        "ID." + id.toString();
      
    const registered = await contract.isRegistered(user);

    document.getElementById("registerBox").style.display =
        registered ? "none" : "block";  

      
      
   // Load all user data first
   await loadData();

  await loadUserData();

  await loadBigCoinData();   
  await loadMonthlyRoyaltyData();
  await loadBigFundPoolData();
      
  document.getElementById("systemBox").style.display = "grid";
  document.getElementById("userBox").style.display = "none";

  document.getElementById("tabSystem").classList.add("active");
  document.getElementById("tabUser").classList.remove("active");
      
      
   // Start leaderboard after the current UI has rendered
    setTimeout(() => {

        loadLeaderboard().catch(err => {

           console.error(err);

        });

    }, 0);
   
    startTimers(); // ✅ ADDED
    listenEvents();
    

  } catch (err) {
    console.log(err);
  }
}



async function updateWalletDisplay(){

    if(!user) return;

    if(!usernameContract){
        document.getElementById("wallet").innerText =
            user.substring(0,6) + "..." + user.substring(user.length-4);
        return;
    }

    try{

        const hasName = await usernameContract.hasUsername(user);

        if(hasName){

            const username = await usernameContract.getUsername(user);

            document.getElementById("wallet").innerHTML = "👤 " + username;

        }else{

            document.getElementById("wallet").innerHTML = "➕ Set Username";

        }

    }catch(err){

        document.getElementById("wallet").innerText =
            user.substring(0,6) + "..." + user.substring(user.length-4);

    }

}



// ========================== LOAD DASHBOARD DATA ==========================
async function loadData(){
  try{
    
    // ✅ SYSTEM DATA ONLY
   document.getElementById("epoch").innerText =
     await contract.currentEpoch();

  const rewards = await contract.pendingReward(user);

  document.getElementById("pendingUSDT").innerText =
    Number(ethers.utils.formatUnits(rewards, 6)).toFixed(2);

  const rewardPoolUSDT = await contract.rewardPoolUSDT();
 
    document.getElementById("rewardPoolUSDT").innerText =
      Number(ethers.utils.formatUnits(rewardPoolUSDT, 6)).toFixed(2);
    

    // ✅ FETCH EPOCH START
    epochStartFromContract = Number(await contract.epochStart());

    document.getElementById("epochStart").innerText =
      formatTime(epochStartFromContract);

    epochDurationFromContract = Number(await contract.getEpochDuration());

    // ✅ NEXT EPOCH
    // ================= NEXT EPOCH (FINAL FIX) =================
    if (epochStartFromContract > 0 && epochDurationFromContract > 0) {

  const nextEpoch = epochStartFromContract + epochDurationFromContract;

  document.getElementById("nextEpoch").innerText =
    formatTime(nextEpoch);

  // ✅ Used by claimTimer (same countdown)
    } 

  }catch(e){
    console.log(e);
  }
}



async function loadMonthlyRoyaltyData() {
    if (!contract || !user) return;

    try {
        const [
            monthlyEpoch,
            monthlyPool,
            pending,
            lastSnapshot,
            epochStatus
        ] = await Promise.all([
            contract.currentMonthlyEpoch(),
            contract.monthlyRewardPoolUSDT(),
            contract.pendingMonthlyRoyalty(user),
            contract.getLastMonthlyRewardSnapshot(),
            contract.getMonthlyEpochStatus()
        ]);

        document.getElementById("pendingMonthlyRoyaltyUSDT").innerText =
            Number(formatUSDT(pending)).toFixed(2);

        
        document.getElementById("monthlyRewardPoolUSDT").innerText =
            Number(formatUSDT(monthlyPool)).toFixed(2);

        document.getElementById("lastMonthlyRewardUSDT").innerText =
            Number(formatUSDT(lastSnapshot)).toFixed(2);

        // Time left until monthly epoch ends
        const isEnded = epochStatus[0];
        const timeLeft = Number(epochStatus[1]);

        const timeElement =
            document.getElementById("monthlyEpochTimeLeft");

        if (isEnded) {
            timeElement.innerText = "Round Ended";
        } else {
            const days = Math.floor(timeLeft / 86400);
            const hours = Math.floor((timeLeft % 86400) / 3600);
            const minutes = Math.floor((timeLeft % 3600) / 60);

            timeElement.innerText =
                `${days}d ${hours}h ${minutes}m`;
        }

        const claimButton =
            document.getElementById("claimMonthlyRoyaltyBtn");

        if (claimButton) {
            claimButton.disabled = pending.isZero();
            claimButton.innerText = pending.isZero()
                ? "No Monthly Royalty Available"
                : "Claim Monthly Royalty";
        }

        const statusElement =
            document.getElementById("monthlyRoyaltyStatus");

        if (statusElement) {
            statusElement.innerText = pending.isZero()
                ? "No pending monthly royalty available."
                : "Your monthly royalty is available to claim.";
        }

    } catch (error) {
        console.error("Monthly Royalty data error:", error);

        const statusElement =
            document.getElementById("monthlyRoyaltyStatus");

        if (statusElement) {
            statusElement.innerText =
                "Unable to load monthly royalty details.";
        }
    }
}



// ========================== TIMER ==========================
// ========================== TIMER ==========================
function startTimers() {
    if (timerStarted) return;
    timerStarted = true;

    function updateTimers() {
        const now = Math.floor(Date.now() / 1000);
        const start = epochStartFromContract;
        const duration = epochDurationFromContract;

        if (!start || !duration) return;

        const nextEpoch = start + duration;
        let remaining = Math.max(0, nextEpoch - now);

        const d = Math.floor(remaining / 86400);
        remaining %= 86400;

        const h = Math.floor(remaining / 3600);
        remaining %= 3600;

        const m = Math.floor(remaining / 60);
        const s = remaining % 60;

        const timeText = `${d}d ${h}h ${m}m ${s}s`;

        document.getElementById("epochTimer").innerText = timeText;
        document.getElementById("claimTimer").innerText = timeText;
    }

    updateTimers();
    setInterval(updateTimers, 1000);
}
// ========================== HANDLE TRANSACTIONS ==========================
async function handleTx(tx){
  txFinished = false;
  try{
    // ⏳ waiting wallet confirm
    document.getElementById("status").innerHTML =
      `<span class="tx-pending">⏳ Waiting for confirmation...</span>`;

    const sent = await tx;

    // 🔄 pending with polygonscan link
    document.getElementById("status").innerHTML =
      `<a href="https://polygonscan.com/tx/${sent.hash}" target="_blank">
        🔄 Transaction Pending (View)
      </a>`;

    await sent.wait();

    // Refresh dashboard immediately after confirmation
    await loadData();
    await loadUserData();  
    await loadBigCoinData();
    await loadMonthlyRoyaltyData();
    await loadBigFundPoolData();

    document.getElementById("status").innerHTML =
      `<span class="tx-success">✅ Transaction Confirmed</span>`;

    // wait 2 seconds before allowing events
    setTimeout(()=>{
      txFinished = true;
    },2000);

  }catch(e){
    document.getElementById("status").innerHTML =
      `<span class="tx-fail">❌ Transaction Failed</span>`;
  }
}

// ========================== USER ACTIONS ==========================
async function register() {
  const ref = document.getElementById("ref").value.trim();

  if (!ethers.utils.isAddress(ref)) {
    document.getElementById("status").innerText =
      "Enter a valid referrer wallet address.";
    return;
  }

  handleTx(contract.register(ref));
}

async function approveUSDT() {
  const amount = "15000";
  const value = ethers.utils.parseUnits(amount, 6);

  handleTx(
    usdt.approve(contractAddress, value)
  );
}

async function joinLevel(l){
  if(l==1) handleTx(contract.joinLevel1());
  if(l==2) handleTx(contract.joinLevel2());
  if(l==3) handleTx(contract.joinLevel3());
  if(l==4) handleTx(contract.joinLevel4());
  if(l==5) handleTx(contract.joinLevel5());
  if(l==6) handleTx(contract.joinLevel6());
  if(l==7) handleTx(contract.joinLevel7());
  if(l==8) handleTx(contract.joinLevel8());
  if(l==9) handleTx(contract.joinLevel9());
  if(l==10) handleTx(contract.joinLevel10());
}

async function claimReward(){
  handleTx(contract.claimReward());
}


async function claimMonthlyRoyalty() {
    handleTx(contract.claimMonthlyRoyalty());
}


async function loadBigCoinData() {
    const availableEl = document.getElementById("availableBigCoins");
    const claimedEl = document.getElementById("totalClaimedBigCoins");
    const button = document.getElementById("claimBigCoinsBtn");
    const status = document.getElementById("bigCoinStatus");

    if (!bigToken || !user) {
        availableEl.innerText = "0.00";
        claimedEl.innerText = "0.00";
        button.disabled = true;
        button.innerText = "Connect Wallet to Claim";
        return;
    }

    try {
        availableEl.innerText = "Loading...";
        claimedEl.innerText = "Loading...";

        const results = await Promise.all([
            bigToken.availableForClaim(user),
            bigToken.stakedCoins(user),
            bigToken.levelRewardMintingEnabled()
        ]);

        const available = results[0];
        const claimed = results[1];
        const enabled = results[2];

        availableEl.innerText =
            Number(ethers.utils.formatUnits(available, 18)).toLocaleString(
                "en-US",
                { maximumFractionDigits: 2 }
            );

        claimedEl.innerText =
            Number(ethers.utils.formatUnits(claimed, 18)).toLocaleString(
                "en-US",
                { maximumFractionDigits: 2 }
            );

        const canClaim = enabled && available.gt(0);

        button.disabled = !canClaim;
        button.innerText = !enabled
            ? "Claims Temporarily Disabled"
            : canClaim
                ? "Claim BIG Coins"
                : "No Coins Available";

        status.innerText = !enabled
            ? "BIG coin claims are currently disabled."
            : canClaim
                ? "Your eligible, unclaimed level rewards are ready."
                : "No unclaimed level rewards. Complete another level to earn more.";

    } catch (err) {
        console.error("BIG coin data error:", err);
        availableEl.innerText = "--";
        claimedEl.innerText = "--";
        button.disabled = true;
        button.innerText = "Unable to Load Coins";
        status.innerText =
            "Could not load BIG coin data. Check the token contract address and network.";
    }
}


async function claimBigCoins() {
    if (!bigToken || !user) {
        document.getElementById("bigCoinStatus").innerText =
            "Please connect your wallet first.";
        return;
    }

    const button = document.getElementById("claimBigCoinsBtn");
    const status = document.getElementById("bigCoinStatus");

    try {
        button.disabled = true;
        button.innerText = "Confirm in Wallet...";
        status.innerText = "Please confirm the transaction in your wallet.";

        const tx = await bigToken.claimLevelReward();

        button.innerText = "Claiming...";
        status.innerText = "Transaction submitted. Waiting for confirmation...";

        await tx.wait();

        await loadBigCoinData();

        // Refresh main dashboard in case the level or other data changed.
        await loadUserData();

        status.innerText = "BIG coins claimed successfully✅";
    } catch (err) {
        console.error("BIG coin claim error:", err);

        status.innerText =
            err?.code === 4001
                ? "Transaction cancelled in wallet."
                : (err?.reason || err?.error?.message || "Claim failed. Check the wallet and contract.");

        await loadBigCoinData();
    }
}


async function withdrawIncome() {
    if (!contract || !user) {
        document.getElementById("status").innerText =
            "Please connect your wallet first.";
        return;
    }

    try {
        document.getElementById("status").innerText =
            "Waiting for wallet confirmation...";

        const tx = await contract.withdrawIncome();

        document.getElementById("status").innerText =
            "Withdrawal transaction pending...";

        await tx.wait();

        document.getElementById("status").innerText =
            "✅ USDT withdrawal successful!";

        await loadUserData();

    } catch (err) {
        console.error("Withdrawal error:", err);

        document.getElementById("status").innerText =
            "❌ Withdrawal failed or cancelled.";
    }
}





// ========================== EVENT LISTENERS ==========================
function listenEvents() {
  if (!contract || !user) return;

  try {
    contract.on("Registered", (userAddr, referrer) => {
    if(userAddr.toLowerCase() === user.toLowerCase()){

        const showEvent = () => {
            document.getElementById("status").innerText =
              `Registered successfully with referrer: ${referrer}`;
            loadData();
        };

        if(txFinished){
            showEvent();
        }else{
            const timer = setInterval(()=>{
                if(txFinished){
                    clearInterval(timer);
                    showEvent();
                }
            },500);
        }
    }
});

   contract.on("LevelJoined", (userAddr, level, usdtAmount) => {

    if(userAddr.toLowerCase() !== user.toLowerCase()) return;

    const showEvent = async ()=>{
        document.getElementById("status").innerHTML =
       `✅ Joined Level ${level}<br>
       USDT: ${Number(
          ethers.utils.formatUnits(usdtAmount, 6)
       ).toFixed(4)}`

        loadData();
        loadUserData();
    };

    if(txFinished){
        showEvent();
    }else{
        const timer = setInterval(()=>{
            if(txFinished){
                clearInterval(timer);
                showEvent();
            }
        },500);
    }
});

   contract.on(
  "RewardClaimed",
  (userAddr, usdtReward, epoch, blockNumber) => {

    if(userAddr.toLowerCase() !== user.toLowerCase()) return;

    const showEvent = ()=>{
        document.getElementById("status").innerHTML =
        `✅ Reward Claimed<br>
         USDT: ${Number(
            ethers.utils.formatUnits(usdtReward,6)
         ).toFixed(4)}`;

        loadData();
        loadUserData();
    };

    if(txFinished){
        showEvent();
    }else{
        const timer = setInterval(()=>{
            if(txFinished){
                clearInterval(timer);
                showEvent();
            }
        },500);
    }
});

  } catch (err) {
    console.log(err);
  }
}

// ========================== INITIALIZE ==========================
// AUTO-FILL REFERRAL ADDRESS
function autoFillReferral() {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref");
    const input = document.getElementById("ref");

    if (ref && input && ethers.utils.isAddress(ref)) {
        input.value = ref;
    }
}

document.addEventListener("DOMContentLoaded", autoFillReferral);
autoFillReferral();

// ========================== REWARD CALCULATOR ==========================
function calculateReward() {

    document.getElementById("calcBaseWeight").value =
        document.getElementById("baseWeight").innerText;

    document.getElementById("calcTempWeight").value =
        document.getElementById("tempWeight").innerText;

    document.getElementById("calcTotalWeight").value =
        document.getElementById("epochWeight").innerText;

    const poolUSDT = parseFloat(
        document.getElementById("lastEpochRewardUSDT").innerText
    ) || 0;

    const base = parseFloat(
        document.getElementById("calcBaseWeight").value
    ) || 0;

    const temp = parseFloat(
        document.getElementById("calcTempWeight").value
    ) || 0;

    const total = parseFloat(
        document.getElementById("calcTotalWeight").value
    ) || 0;

    const userWeight = base + temp;

    if (total === 0) {
        document.getElementById("rewardResult").innerHTML =
            "⚠️ No participants yet";
        return;
    }

    const usdtReward = (poolUSDT * userWeight) / total;

    document.getElementById("rewardResult").innerHTML =
        `Estimated USDT Reward: ${usdtReward.toFixed(4)} USDT`;
}




// ================= TAB SWITCH =================

// ================= SYSTEM TAB =================
async function showSystem(){

  document.getElementById("systemBox").style.display = "grid";
  document.getElementById("userBox").style.display = "none";

  document.getElementById("tabSystem").classList.add("active");
  document.getElementById("tabUser").classList.remove("active");

  // ✅ LOADING STATE
  
  document.getElementById("epoch").innerText = "⏳ Loading...";
  document.getElementById("pendingUSDT").innerText = "⏳ Loading...";

  document.getElementById("rewardPoolUSDT").innerText = "⏳ Loading...";
  document.getElementById("epochWeight").innerText = "⏳ Loading...";
  document.getElementById("epochStart").innerText = "⏳ Loading...";
  document.getElementById("nextEpoch").innerText = "⏳ Loading...";
  
  document.getElementById("monthlyEpochTimeLeft").innerText = "⏳ Loading...";
  document.getElementById("pendingMonthlyRoyaltyUSDT").innerText = "⏳ Loading...";
  
  // ✅ FETCH DATA
  await loadData();
  await loadMonthlyRoyaltyData();
}


// ================= USER TAB =================
async function showUser(){

  document.getElementById("systemBox").style.display = "none";
  document.getElementById("userBox").style.display = "grid";

  document.getElementById("tabUser").classList.add("active");
  document.getElementById("tabSystem").classList.remove("active");

  // ✅ LOADING STATE
  document.getElementById("level").innerText = "⏳ Loading...";
  document.getElementById("baseWeight").innerText = "⏳ Loading...";
  document.getElementById("tempWeight").innerText = "⏳ Loading...";
  document.getElementById("totalWeight").innerText = "⏳ Loading...";
  document.getElementById("downline").innerText = "⏳ Loading...";
  document.getElementById("referrer").innerText = "⏳ Loading...";
  document.getElementById("lastEpochRewardUSDT").innerText = "⏳ Loading...";
  document.getElementById("lastClaimEpoch").innerText = "⏳ Loading...";
  document.getElementById("lastMonthlyRewardUSDT").innerText = "⏳ Loading...";
  document.getElementById("totalRoyaltyEarnedUSDT").innerText = "⏳ Loading...";

  
  // ✅ FETCH DATA
  await loadUserData();
  await loadMonthlyRoyaltyData();
}


// ================= USER DATA =================

async function loadUserData(){
  try{
    if(!contract || !user){
      console.log("Wallet not connected");
      return;
    }

    const u = await contract.users(user);

    document.getElementById("totalInvestedUSDT").innerText =
    Number(ethers.utils.formatUnits(
        await contract.getTotalInvestedUSDT(user), 6
    )).toFixed(2);
      
     
    document.getElementById("userEarnedUSDT").innerText =
       Number(ethers.utils.formatUnits(
          await contract.getTotalEarnedUSDT(user), 6
    )).toFixed(2);

    document.getElementById("totalRoyaltyEarnedUSDT").innerText =
       Number(ethers.utils.formatUnits(
          await contract.getTotalRoyaltyEarnedUSDT(user), 6
    )).toFixed(2);

   document.getElementById("incomeBalanceUSDT").innerText =
       Number(ethers.utils.formatUnits(
          await contract.getIncomeBalanceUSDT(user), 6
    )).toFixed(2);

    document.getElementById("level").innerText = u[1];

    document.getElementById("approveUSDTSection").style.display =
        Number(u[1]) >= 1 ? "none" : "block";
      
    // Update completed level button colours
   const completedLevel = Number(u[1]);

   document.querySelectorAll("#joinLevelsBox button").forEach((btn, i) => {
       btn.classList.toggle("level-completed", i < completedLevel);
   });

      
    document.getElementById("baseWeight").innerText = u[2];
    document.getElementById("tempWeight").innerText = u[3];
    document.getElementById("lastClaimEpoch").innerText = u[5];
    document.getElementById("totalWeight").innerText =
      await contract.totalWeight();

    document.getElementById("downline").innerText =
      await contract.downlineCount(user);

    const snapshot = await contract.getLastEpochRewardSnapshot();

   document.getElementById("lastEpochRewardUSDT").innerText =
      Number(ethers.utils.formatUnits(snapshot, 6)).toFixed(2);

    document.getElementById("epochWeight").innerText =
      await contract.epochTotalWeight();

    
    let ref = u[0];
    if(ref === "0x0000000000000000000000000000000000000000"){
      document.getElementById("referrer").innerText = "No Referrer";
    }else{
      document.getElementById("referrer").innerText =
        ref.slice(0,6) + "..." + ref.slice(-6);
    }

  }catch(e){
    console.log("User load error:", e);
  }
}


// ======copy Referral Adress======

function copyRef(){
  const link = document.getElementById("refLink").value;

  if(!link){
    alert("Connect wallet first");
    return;
  }

  navigator.clipboard.writeText(link);
  alert("✅ Link copied!");
}







// =========================================
// LOAD LAST EPOCH LEADERBOARD (FAST + CACHE)
// =========================================

async function loadLeaderboard(){

    try{

        if(!contract || !provider) return;

        const board = document.getElementById("leaderboard");

        if(!board) return;

        board.innerHTML =
        "<div class='leader-loading'>Loading Leaderboard...</div>";

        const currentEpoch = Number(
            await contract.currentEpoch()
        );

        const lastEpoch = currentEpoch - 1;

        if(lastEpoch < 0){

            renderLeaderboard([]);

            return;

        }

        // ==========================
        // SHOW CACHE INSTANTLY
        // ==========================

        const cacheKey = "leaderboard_" + lastEpoch;

        const cache = localStorage.getItem(cacheKey);

        if(cache){

            try{

                leaderboard = JSON.parse(cache);

                renderLeaderboard(leaderboard);

            }catch(e){}

        }

        // ==========================
        // READ EVENTS
        // ==========================
          // ==========================
// READ EVENTS (DEBUG)
// ==========================

const DEPLOY_BLOCK = 98686179;

const latestBlock = await provider.getBlockNumber();

const epochSeconds = Number(await contract.getEpochDuration());

const avgBlockTime = 1.5;

const blocksPerEpoch = Math.ceil(epochSeconds / avgBlockTime);

const safetyBlocks = 20000;

console.log("Latest Block:", latestBlock);
console.log("Epoch Seconds:", epochSeconds);
console.log("Blocks Per Epoch:", blocksPerEpoch);

const fromBlock = Math.max(
    DEPLOY_BLOCK,
    latestBlock - blocksPerEpoch - safetyBlocks
);

console.log("From Block:", fromBlock);

const filter = contract.filters.RewardClaimed();

const events = [];

const CHUNK = 10000;

for (let start = fromBlock; start <= latestBlock; start += CHUNK) {

    const end = Math.min(start + CHUNK - 1, latestBlock);

    try {

        const logs = await contract.queryFilter(
            filter,
            start,
            end
        );

        events.push(...logs);

    } catch (err) {

        console.log("Chunk failed:", start);

    }

}

console.log("Events:", events.length);
        
        // ==========================
        // BUILD USERS
        // ==========================

        const users = {};

        for(const e of events){

            if(Number(e.args.epoch)!==lastEpoch)
                continue;

            const wallet = e.args.user;

            if(!users[wallet]){

                users[wallet]={

                    wallet,

                    username:"",

                    

                    usdt:0

                };

            }

        

            users[wallet].usdt += Number(

                ethers.utils.formatUnits(

                    e.args.usdtReward,

                    6

                )

            );

        }

        // ==========================
        // LOAD USERNAMES
        // ==========================

        const wallets =

        Object.keys(users);

        await Promise.all(

            wallets.map(

                async(wallet)=>{

                    try{

                        let username =

                        await usernameContract.getUsername(

                            wallet

                        );

                        if(

                            !username ||

                            username.trim()===""

                        ){

                            username =

                            wallet.substring(0,6)

                            +"..."+

                            wallet.substring(

                                wallet.length-4

                            );

                        }

                        users[wallet].username =

                        username;

                    }

                    catch{

                        users[wallet].username =

                        wallet.substring(0,6)

                        +"..."+

                        wallet.substring(

                            wallet.length-4

                        );

                    }

                }

            )

        );

        // ==========================
        // SORT
        // ==========================

       // ==========================
// BUILD LEADERBOARD
// ==========================
 leaderboard = Object.values(users).filter(u =>
    u.usdt > 0
);

leaderboard.sort((a, b) => b.usdt - a.usdt);

leaderboard = leaderboard.slice(0, 20);

    // ==========================
        // SAVE CACHE
        // ==========================

        localStorage.setItem(

            cacheKey,

            JSON.stringify(

                leaderboard

            )

        );

        renderLeaderboard(

            leaderboard

        );

    }

    catch(err){

        console.error(

            "Leaderboard:",

            err

        );

        document.getElementById(

            "leaderboard"

        ).innerHTML =

        "<div class='leader-loading'>Failed to load leaderboard</div>";

    }











    // =========================================
// RENDER LEADERBOARD
// =========================================

function renderLeaderboard(data){

    const box = document.getElementById("leaderboard");

    if(!box) return;

    if(!data || data.length===0){

        box.innerHTML=`
        <div class="leader-empty">
            No rewards claimed in last epoch.
        </div>`;

        return;

    }

    let html="";

    const total=Math.min(data.length,20);

    for(let i=0;i<total;i++){

        const u=data[i];

        let medal="";
        let cls="leader-item";

        if(i===0){

            medal="🥇";
            cls+=" gold";

        }
        else if(i===1){

            medal="🥈";
            cls+=" silver";

        }
        else if(i===2){

            medal="🥉";
            cls+=" bronze";

        }

        const walletShort=
        u.wallet.substring(0,8)+
        "..."+
        u.wallet.substring(u.wallet.length-4);

        html+=`

        <div class="${cls}">

            <div class="leader-rank">

                ${medal || (i+1)}

            </div>

            <div class="leader-center">

                <div class="leader-name">

                    ${u.username}

                </div>

                <div class="leader-wallet">

                    ${walletShort}

                </div>

            </div>

            <div class="leader-right">

                <div class="leader-usdt">
    
                ${Number(u.usdt).toFixed(4)} USDT
                
                </div>

            </div>

        </div>

        `;

    }

    box.innerHTML=html;

}
}





async function setOrEditUsername(){

    if(!user){

        alert("Connect wallet first");

        return;

    }

    try{

        const hasName = await usernameContract.hasUsername(user);

        let oldName = "";

        if(hasName){

            oldName = await usernameContract.getUsername(user);

        }

        const username = prompt(
            hasName ? "Edit Username" : "Set Username",
            oldName
        );

        if(username === null) return;

        if(username.trim() === ""){

            alert("Username cannot be empty");

            return;

        }

        let tx;

        if(hasName){

            tx = await usernameContract.editUsername(username.trim());

        }else{

            tx = await usernameContract.setUsername(username.trim());

        }

        document.getElementById("status").innerHTML =
            "⏳ Waiting for confirmation...";

        await tx.wait();

        document.getElementById("status").innerHTML =
            "✅ Username Updated";

        await updateWalletDisplay();

    }catch(err){

        console.log(err);

        document.getElementById("status").innerHTML =
            "❌ Username Update Failed";

    }

}



document.querySelectorAll('#myMenu a, #myMenu button').forEach(function(item) {
  item.addEventListener('click', function() {
    document.getElementById('myMenu').style.display = 'none';
  });
});





/* LEADERBOARD TOUCH SCROLL */
(function () {
    const list = document.getElementById("leaderboard");
    if (!list) return;

    list.style.display = "block";
    list.style.height = "300px";
    list.style.maxHeight = "300px";
    list.style.overflowY = "auto";
    list.style.overflowX = "hidden";
    list.style.touchAction = "pan-y";
    list.style.webkitOverflowScrolling = "touch";

    list.addEventListener("touchmove", function (e) {
        e.stopPropagation();
    }, { passive: true });
})();





window.addEventListener("scroll", function () {
    const btn = document.querySelector(".menu-btn");
    if (!btn) return;

    btn.style.transform = window.scrollY > 50
        ? "scale(0.5)"
        : "scale(1)";
});




window.addEventListener("scroll", function () {
    const btn = document.querySelector(".menu-btn");
    if (!btn) return;

    if (window.scrollY > 50) {
        btn.style.setProperty("position", "fixed", "important");
        btn.style.setProperty("right", "0px", "important");
        btn.style.setProperty("left", "auto", "important");
        btn.style.setProperty("z-index", "99999", "important");
    } else {
        btn.style.removeProperty("position");
        btn.style.removeProperty("right");
        btn.style.removeProperty("left");
        btn.style.removeProperty("z-index");
    }
});







/* ==========================================
   BIGFUND POOL DASHBOARD
========================================== */

let bfPoolTimerStarted = false;
let bfPoolSecondsLeft = 0;
let bfPoolEnded = false;

// USDT amount formatting
function bfFormatUSDT(value) {
    return Number(
        ethers.utils.formatUnits(value, 6)
    ).toFixed(2);
}

// Load all BigFund Pool details
async function loadBigFundPoolData() {

    const status = document.getElementById("bfPoolStatus");
    const joinBtn = document.getElementById("bfJoinBtn");
    const claimBtn = document.getElementById("bfClaimBtn");

    if (!contract || !user) {
        status.innerText = "Connect your wallet first.";
        return;
    }

    try {
        status.innerText = "Loading BigFund Pool details...";

        const [
            pool,
            snapshot,
            epoch,
            epochStatus,
            isHolder,
            holderID,
            holderWeight,
            totalWeight,
            pending,
            eligible
        ] = await Promise.all([
            contract.bigFundPoolUSDT(),
            contract.bigFundRewardSnapshotUSDT(),
            contract.currentBigFundEpoch(),
            contract.getBigFundEpochStatus(),
            contract.getBigFundHolderStatus(user),
            contract.getBigFundHolderID(user),
            contract.getBigFundHolderWeight(user),
            contract.getTotalBigFundWeight(),
            contract.pendingBigFundReward(user),
            contract.isEligibleForBigFundHolder(user)
        ]);

        // Display pool balance
        document.getElementById("bfPoolBalance").innerText =
            bfFormatUSDT(pool);

        // Display reward snapshot
        document.getElementById("bfRewardSnapshot").innerText =
            bfFormatUSDT(snapshot);

        // Display current BigFund round
        document.getElementById("bfCurrentEpoch").innerText =
            epoch.toString();

        // Display holder information
        document.getElementById("bfHolderStatus").innerText =
            isHolder ? "Joined ✓" : eligible ? "Eligible" : "Not Eligible";

        document.getElementById("bfHolderID").innerText =
            isHolder ? holderID.toString() : "--";

        document.getElementById("bfHolderWeight").innerText =
            holderWeight.toString();

        document.getElementById("bfTotalHolderWeight").innerText =
            totalWeight.toString();

        // Display pending reward
        document.getElementById("bfPendingReward").innerText =
            bfFormatUSDT(pending);

        // Countdown: contract returns ended status and remaining seconds
        bfPoolEnded = epochStatus[0];
        bfPoolSecondsLeft = Number(epochStatus[1]);

        updateBigFundCountdown();

        // Join only when eligible and not already registered as holder
        joinBtn.disabled = isHolder || !eligible;

        joinBtn.innerText = isHolder
            ? "Already Joined"
            : eligible
                ? "Join BigFund Pool"
                : "Level / Royalty Requirement Not Met";

        // Claim button is available only to holders with a pending reward
        const canClaim =
            isHolder && pending.gt(0);

        claimBtn.disabled = !canClaim;

        claimBtn.innerText = canClaim
            ? "Claim BigFund Reward"
            : !isHolder
                ? "Join Pool First"
                : "No Pending Reward";

        if (!eligible && !isHolder) {
            status.innerText =
                "Not eligible yet. Check your level and royalty requirements.";
        } else if (isHolder && pending.gt(0)) {
            status.innerText =
                "Pending reward detected. Check the round and confirm your claim in your wallet.";
        } else if (isHolder) {
            status.innerText =
                "You are a BigFund holder. No pending reward is currently available.";
        } else {
            status.innerText =
                "You are eligible to join the BigFund Pool.";
        }

    } catch (err) {
        console.error("BigFund Pool load error:", err);

        status.innerText =
            "Unable to load BigFund Pool data. Check the contract address, ABI and network.";
    }
}


// Countdown display
function updateBigFundCountdown() {

    const el = document.getElementById("bfPoolTimeLeft");

    if (bfPoolEnded) {
        el.innerText = "Round Ended";
        return;
    }

    const days = Math.floor(bfPoolSecondsLeft / 86400);
    const hours = Math.floor((bfPoolSecondsLeft % 86400) / 3600);
    const minutes = Math.floor((bfPoolSecondsLeft % 3600) / 60);
    const seconds = bfPoolSecondsLeft % 60;

    el.innerText =
        `${days}d ${hours}h ${minutes}m ${seconds}s`;
}


// Join BigFund Pool
async function joinBigFundPool() {

    if (!contract || !user) {
        alert("Connect wallet first.");
        return;
    }

    const btn = document.getElementById("bfJoinBtn");
    const status = document.getElementById("bfPoolStatus");

    try {
        btn.disabled = true;
        btn.innerText = "Confirm in Wallet...";
        status.innerText = "Confirm the Join transaction in your wallet.";

        const tx = await contract.joinBigFundPool();

        status.innerText = "Transaction submitted. Waiting for confirmation...";

        await tx.wait();

        status.innerText = "BigFund Pool join transaction confirmed.";

        await loadBigFundPoolData();
        await loadUserData();

    } catch (err) {
        console.error("BigFund join error:", err);

        status.innerText =
            err?.reason ||
            err?.error?.message ||
            (err?.code === 4001
                ? "Transaction cancelled in wallet."
                : "Join failed. Check eligibility and contract requirements.");

        await loadBigFundPoolData();
    }
}


// Claim BigFund Pool reward
async function claimBigFundPool() {

    if (!contract || !user) {
        alert("Connect wallet first.");
        return;
    }

    const btn = document.getElementById("bfClaimBtn");
    const status = document.getElementById("bfPoolStatus");

    try {
        btn.disabled = true;
        btn.innerText = "Confirm in Wallet...";
        status.innerText = "Confirm the BigFund reward claim in your wallet.";

        const tx = await contract.claimBigFundPool();

        status.innerText = "Claim transaction submitted. Waiting for confirmation...";

        await tx.wait();

        status.innerText = "BigFund Pool claim transaction confirmed.";

        await loadBigFundPoolData();
        await loadUserData();
        await loadData();

    } catch (err) {
        console.error("BigFund claim error:", err);

        status.innerText =
            err?.reason ||
            err?.error?.message ||
            (err?.code === 4001
                ? "Transaction cancelled in wallet."
                : "Claim failed. Check round status and claim eligibility.");

        await loadBigFundPoolData();
    }
}


// Update countdown once per second.
// Refresh on-chain status periodically to avoid stale data.
if (!bfPoolTimerStarted) {
    bfPoolTimerStarted = true;

    setInterval(() => {
        if (!bfPoolEnded && bfPoolSecondsLeft > 0) {
            bfPoolSecondsLeft--;
            updateBigFundCountdown();
        }
    }, 1000); 
}







// TERMS & CONDITIONS
const termsCheckbox = document.getElementById("termsAccept");
const registerButton = document.getElementById("registerBtn");

// Initially disable Register button
registerButton.disabled = true;

// Checkbox tick Register active
termsCheckbox.addEventListener("change", function () {
    registerButton.disabled = !this.checked;
});

// Open popup
function openTermsModal() {
    document.getElementById("termsModal").style.display = "flex";
}

// OK click popup close
function closeTermsModal() {
    document.getElementById("termsModal").style.display = "none";
}







/* ==================================================
   BIGFUND DEX
   Uses existing Dex wallet:
   provider, signer, user, usdt
   Ethers.js v5.7.2
================================================== */

              
        
/* =========================================================
   BIGFUND DEX - FINAL JS
   Uses existing Dex connectWallet(), provider, signer, user
   Ethers.js 5.7.2
========================================================= */

// IMPORTANT: Use the DEPLOYED BIGFUND DEX address here.
// This is NOT the BIG token address.
const BF_DEX_ADDRESS = "0x7575F5eE5bF836527BeD015Bfa985aDE3dD11458";

let bfDex = null;
let bfBig = null;
let bfUsdt = null;

let bfTokenUnit = ethers.BigNumber.from("1000000000000000000");
let bfPrice = ethers.constants.Zero;
let bfBigBalance = ethers.constants.Zero;
let bfUsdtBalance = ethers.constants.Zero;
let bfRemaining = ethers.constants.Zero;
let bfDailyAmount = ethers.constants.Zero;
let bfDailyLimit = ethers.constants.Zero;

let bfDailyTax = 20;
let bfCooldown = 0;
let bfPaused = false;
let bfPairEnabled = false;
let bfBusy = false;
let bfReady = false;

let bfRefreshTimer = null;
let bfCooldownTimer = null;


// ===================== CONTRACT ABIs =====================

const bfDexABI = [
  "function token() view returns(address)",
  "function usdt() view returns(address)",
  "function usdPrice() view returns(uint256)",

  "function paused() view returns(bool)",
  "function usdtPairEnabled() view returns(bool)",

  "function purchasedCoins(address) view returns(uint256)",
  "function totalSoldCoins(address) view returns(uint256)",

  "function getLastSellRemaining(address) view returns(uint256)",

  "function rewardSellTaxPercent() view returns(uint256)",
  "function dailySellLimitUSDT() view returns(uint256)",

  "function buyWithUSDT(uint256)",
  "function sellPurchasedCoins(uint256)",
  "function sellOnePercent()"
];

const bfErc20ABI = [
  "function balanceOf(address) view returns(uint256)",
  "function allowance(address,address) view returns(uint256)",
  "function approve(address,uint256) returns(bool)",
  "function decimals() view returns(uint8)"
];


// ===================== HTML HELPERS =====================

function bfEl(id) {
  return document.getElementById(id);
}

function bfText(id, value) {
  const el = bfEl(id);
  if (el) el.textContent = value;
}

function bfHidden(id, hidden) {
  const el = bfEl(id);
  if (el) el.hidden = hidden;
}

function bfMessage(message) {
  bfText("bfDexMessage", message);
}

function bfBigFormat(value) {
  return Number(
    ethers.utils.formatUnits(value, 18)
  ).toLocaleString("en-US", {
    maximumFractionDigits: 6
  });
}

function bfUsdtFormat(value) {
  return Number(
    ethers.utils.formatUnits(value, 6)
  ).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 6
  });
}

function bfParseBig(value) {
  return ethers.utils.parseUnits(value, 18);
}

function bfParseUsdt(value) {
  return ethers.utils.parseUnits(value, 6);
}

function bfValid(value) {
  return value !== "" &&
    Number.isFinite(Number(value)) &&
    Number(value) > 0;
}

function bfPriceNumber() {
  return Number(ethers.utils.formatUnits(bfPrice, 6));
}


// ===================== CONNECT TO EXISTING WALLET =====================

async function connectBigfundDex() {
  try {
    if (!provider || !signer || !user) {
      throw new Error("Connect your wallet first.");
    }

    if (
      !ethers.utils.isAddress(BF_DEX_ADDRESS) ||
      BF_DEX_ADDRESS === "PASTE_DEPLOYED_BIGFUND_DEX_ADDRESS"
    ) {
      throw new Error("Set the correct deployed DEX contract address in BF_DEX_ADDRESS.");
    }

    const network = await provider.getNetwork();

    if (network.chainId !== 137) {
      throw new Error("Please switch to Polygon network.");
    }

    bfMessage("Connecting to BIGFUND DEX...");

    bfDex = new ethers.Contract(
      BF_DEX_ADDRESS,
      bfDexABI,
      signer
    );

    // Read token addresses from the DEX contract
    const addresses = await Promise.all([
      bfDex.token(),
      bfDex.usdt()
    ]);

    bfBig = new ethers.Contract(
      addresses[0],
      bfErc20ABI,
      signer
    );

    bfUsdt = new ethers.Contract(
      addresses[1],
      bfErc20ABI,
      signer
    );

    // Contract calculations use BIG = 18 decimals and USDT = 6
    const decimals = await Promise.all([
      bfBig.decimals(),
      bfUsdt.decimals()
    ]);

    if (
      Number(decimals[0]) !== 18 ||
      Number(decimals[1]) !== 6
    ) {
      throw new Error("Token decimals do not match the DEX contract.");
    }

    bfTokenUnit = ethers.BigNumber.from(10).pow(18);

    bfReady = true;

    bfText(
      "bfWallet",
      user.slice(0, 6) + "..." + user.slice(-4)
    );

    await bfLoadDex();

    if (bfRefreshTimer) {
      clearInterval(bfRefreshTimer);
    }

    bfRefreshTimer = setInterval(() => {
      bfLoadDex().catch(error => {
        console.error("DEX refresh:", error);
      });
    }, 20000);

    bfMessage("BIGFUND DEX connected successfully.");

  } catch (error) {
    bfReady = false;
    console.error("BIGFUND DEX connection:", error);
    bfMessage(bfError(error));
  }
}


// ===================== LOAD DEX DATA =====================

async function bfLoadDex() {
  if (!bfReady || !bfDex || !user) return;

  try {
    const data = await Promise.all([
      bfDex.usdPrice(),

      bfBig.balanceOf(user),
      bfUsdt.balanceOf(user),

      // Actual liquidity in DEX contract
      bfBig.balanceOf(BF_DEX_ADDRESS),
      bfUsdt.balanceOf(BF_DEX_ADDRESS),

      // Purchased and sold quantities
      bfDex.purchasedCoins(user),
      bfDex.totalSoldCoins(user),

      // Cooldown and settings
      bfDex.getLastSellRemaining(user),
      bfDex.rewardSellTaxPercent(),
      bfDex.dailySellLimitUSDT(),

      bfDex.paused(),
      bfDex.usdtPairEnabled()
    ]);

    bfPrice = data[0];

    bfBigBalance = data[1];
    bfUsdtBalance = data[2];

    const bigLiquidity = data[3];
    const usdtLiquidity = data[4];

    const purchased = data[5];
    const sold = data[6];

    // Avoid subtraction underflow if daily sales
    // have made totalSoldCoins greater than purchasedCoins.
    bfRemaining = purchased.gte(sold)
      ? purchased.sub(sold)
      : ethers.constants.Zero;

    bfCooldown = Number(data[7].toString());
    bfDailyTax = Number(data[8].toString());
    bfDailyLimit = data[9];

    bfPaused = data[10];
    bfPairEnabled = data[11];

    const price = bfPriceNumber();

    // Price
    bfText("bfPrice", "$" + price.toFixed(6));
    bfText("bfLiquidityPrice", price.toFixed(6) + " USDT");

    // Wallet balances
    bfText(
      "bfBuyBalance",
      bfUsdtFormat(bfUsdtBalance) + " USDT"
    );

    bfText(
      "bfSellBalance",
      bfBigFormat(bfBigBalance) + " BIG"
    );

    bfText(
      "bfDailyBalance",
      bfBigFormat(bfBigBalance) + " BIG"
    );

    bfText(
      "bfRemaining",
      bfBigFormat(bfRemaining) + " BIG"
    );

    // Actual DEX liquidity
    bfText(
      "bfBigLiquidity",
      bfBigFormat(bigLiquidity) + " BIG"
    );

    bfText(
      "bfUsdtLiquidity",
      bfUsdtFormat(usdtLiquidity) + " USDT"
    );

    // Daily settings
    bfText("bfDailyTax", bfDailyTax + "%");
    bfText(
      "bfDailyLimit",
      bfUsdtFormat(bfDailyLimit) + " USDT"
    );

    bfText(
      "bfDexStatus",
      bfPaused
        ? "Paused"
        : bfPairEnabled
          ? "Active"
          : "USDT Pair Disabled"
    );

    bfUpdateBuyQuote();
    bfUpdateSellQuote();
    bfUpdateDailyQuote();

    await bfUpdateApprovals();
    bfUpdateCooldown();
    await bfUpdateButtons();

  } catch (error) {
    console.error("BIGFUND DEX data error:", error);
    bfMessage("DEX data error: " + bfError(error));
  }
}


// ===================== BUY QUOTE =====================

function bfUpdateBuyQuote() {
  try {
    const value = bfEl("bfBuyAmount").value.trim();

    if (!bfValid(value) || bfPrice.isZero()) {
      bfText("bfBuyReceive", "0 BIG");
      return;
    }

    const amount = bfParseUsdt(value);

    // Contract buy tax = 0.5%
    const tax = amount.mul(50).div(10000);
    const net = amount.sub(tax);

    const bigAmount = net
      .mul(bfTokenUnit)
      .div(bfPrice);

    bfText(
      "bfBuyReceive",
      bfBigFormat(bigAmount) + " BIG"
    );

  } catch (error) {
    bfText("bfBuyReceive", "Invalid amount");
  }
}


// ===================== NORMAL SELL QUOTE =====================

function bfUpdateSellQuote() {
  try {
    const value = bfEl("bfSellAmount").value.trim();

    if (!bfValid(value) || bfPrice.isZero()) {
      bfText("bfSellReceive", "0 USDT");
      return;
    }

    const amount = bfParseBig(value);

    const gross = amount
      .mul(bfPrice)
      .div(bfTokenUnit);

    // Contract normal sell tax = 0.5%
    const tax = gross.mul(50).div(10000);
    const net = gross.sub(tax);

    bfText(
      "bfSellReceive",
      bfUsdtFormat(net) + " USDT"
    );

  } catch (error) {
    bfText("bfSellReceive", "Invalid amount");
  }
}


// ===================== DAILY 1% SELL CALCULATION =====================

function bfCalculateDailyAmount() {
  if (
    bfBigBalance.isZero() ||
    bfPrice.isZero()
  ) {
    return ethers.constants.Zero;
  }

  // Contract first calculates 1% of wallet BIG balance
  let amount = bfBigBalance.div(100);

  const initialValue = amount
    .mul(bfPrice)
    .div(bfTokenUnit);

  // Contract checks daily limit BEFORE minimum adjustment
  if (initialValue.gt(bfDailyLimit)) {
    return ethers.constants.Zero;
  }

  // Contract minimum sell value = $0.50
  if (initialValue.lt(500000)) {
    amount = ethers.BigNumber.from("500000")
      .mul(bfTokenUnit)
      .div(bfPrice);
  }

  // Must have enough BIG in wallet
  if (amount.gt(bfBigBalance)) {
    return ethers.constants.Zero;
  }

  return amount;
}


function bfUpdateDailyQuote() {
  try {
    bfDailyAmount = bfCalculateDailyAmount();

    if (bfDailyAmount.isZero()) {
      bfText("bfDailyAmount", "Not available");
      bfText("bfDailyReceive", "0 USDT");
      return;
    }

    const gross = bfDailyAmount
      .mul(bfPrice)
      .div(bfTokenUnit);

    const tax = gross
      .mul(bfDailyTax)
      .div(100);

    const net = gross.sub(tax);

    bfText(
      "bfDailyAmount",
      bfBigFormat(bfDailyAmount) + " BIG"
    );

    bfText(
      "bfDailyReceive",
      bfUsdtFormat(net) + " USDT"
    );

  } catch (error) {
    bfText("bfDailyAmount", "Not available");
    bfText("bfDailyReceive", "0 USDT");
  }
}


// ===================== APPROVAL VISIBILITY =====================

async function bfUpdateApprovals() {
  if (!bfReady || !bfBig || !bfUsdt) return;

  try {
    // BUY USDT approval
    const buyValue = bfEl("bfBuyAmount").value.trim();

    if (bfValid(buyValue)) {
      const amount = bfParseUsdt(buyValue);
      const allowance = await bfUsdt.allowance(
        user,
        BF_DEX_ADDRESS
      );

      bfHidden("bfApproveUSDT", allowance.gte(amount));
    } else {
      bfHidden("bfApproveUSDT", true);
    }

    // NORMAL SELL BIG approval
    const sellValue = bfEl("bfSellAmount").value.trim();

    if (bfValid(sellValue)) {
      const amount = bfParseBig(sellValue);
      const allowance = await bfBig.allowance(
        user,
        BF_DEX_ADDRESS
      );

      bfHidden("bfApproveBIG", allowance.gte(amount));
    } else {
      bfHidden("bfApproveBIG", true);
    }

    // DAILY SELL BIG approval
    if (
      bfDailyAmount &&
      !bfDailyAmount.isZero()
    ) {
      const allowance = await bfBig.allowance(
        user,
        BF_DEX_ADDRESS
      );

      bfHidden(
        "bfApproveDaily",
        allowance.gte(bfDailyAmount)
      );
    } else {
      bfHidden("bfApproveDaily", true);
    }

  } catch (error) {
    console.error("DEX approval check:", error);
    bfMessage("Approval check failed: " + bfError(error));
  }
}


// ===================== BUTTON STATES =====================

async function bfUpdateButtons() {
  if (!bfEl("bfBuyButton")) return;

  const active =
    bfReady &&
    !bfPaused &&
    bfPairEnabled &&
    !bfBusy;

  let buyReady = false;
  let sellReady = false;
  let dailyReady = false;

  try {
    const value = bfEl("bfBuyAmount").value.trim();

    if (bfValid(value) && Number(value) >= 1) {
      const amount = bfParseUsdt(value);
      const allowance = await bfUsdt.allowance(
        user,
        BF_DEX_ADDRESS
      );

      buyReady =
        amount.lte(bfUsdtBalance) &&
        allowance.gte(amount);
    }
  } catch (error) {}

  try {
    const value = bfEl("bfSellAmount").value.trim();

    if (bfValid(value)) {
      const amount = bfParseBig(value);

      const gross = amount
        .mul(bfPrice)
        .div(bfTokenUnit);

      const allowance = await bfBig.allowance(
        user,
        BF_DEX_ADDRESS
      );

      sellReady =
        amount.lte(bfBigBalance) &&
        amount.lte(bfRemaining) &&
        gross.gte(500000) &&
        allowance.gte(amount);
    }
  } catch (error) {}

  try {
    if (
      bfDailyAmount &&
      !bfDailyAmount.isZero() &&
      bfCooldown === 0
    ) {
      const allowance = await bfBig.allowance(
        user,
        BF_DEX_ADDRESS
      );

      dailyReady =
        bfDailyAmount.lte(bfBigBalance) &&
        allowance.gte(bfDailyAmount);
    }
  } catch (error) {}

  bfEl("bfBuyButton").disabled =
    !(active && buyReady);

  bfEl("bfSellButton").disabled =
    !(active && sellReady);

  bfEl("bfDailySell").disabled =
    !(active && dailyReady);
}


// ===================== APPROVE TRANSACTIONS =====================

async function bfApproveToken(token, amount, label) {
  if (bfBusy) return;

  try {
    bfBusy = true;
    await bfUpdateButtons();

    bfMessage("Confirm " + label + " approval in your wallet...");

    const tx = await token.approve(
      BF_DEX_ADDRESS,
      ethers.constants.MaxUint256
    );

    bfMessage("Waiting for approval confirmation...");

    await tx.wait();

    bfMessage(label + " approved successfully.");

    await bfLoadDex();

  } catch (error) {
    console.error(error);
    bfMessage(bfError(error));

  } finally {
    bfBusy = false;
    await bfUpdateApprovals();
    await bfUpdateButtons();
  }
}


async function bfApproveUSDT() {
  try {
    const value = bfEl("bfBuyAmount").value.trim();

    if (!bfValid(value)) {
      throw new Error("Enter USDT amount first.");
    }

    await bfApproveToken(
      bfUsdt,
      bfParseUsdt(value),
      "USDT"
    );

  } catch (error) {
    bfMessage(bfError(error));
  }
}


async function bfApproveBIG() {
  try {
    const value = bfEl("bfSellAmount").value.trim();

    if (!bfValid(value)) {
      throw new Error("Enter BIG amount first.");
    }

    await bfApproveToken(
      bfBig,
      bfParseBig(value),
      "BIG"
    );

  } catch (error) {
    bfMessage(bfError(error));
  }
}


async function bfApproveDaily() {
  try {
    if (!bfDailyAmount || bfDailyAmount.isZero()) {
      throw new Error("Daily sell amount is not available.");
    }

    await bfApproveToken(
      bfBig,
      bfDailyAmount,
      "Daily BIG"
    );

  } catch (error) {
    bfMessage(bfError(error));
  }
}


// ===================== SEND TRANSACTION =====================

async function bfSendTransaction(txPromise, title) {
  if (bfBusy) return false;

  bfBusy = true;
  await bfUpdateButtons();

  const link = bfEl("bfDexTxLink");
  if (link) link.hidden = true;

  try {
    bfMessage(title + ": Confirm transaction in your wallet.");

    const tx = await txPromise;

    if (link) {
      link.href = "https://polygonscan.com/tx/" + tx.hash;
      link.hidden = false;
    }

    bfMessage(title + ": Waiting for confirmation...");

    const receipt = await tx.wait();

    if (receipt.status !== 1) {
      throw new Error("Transaction failed.");
    }

    bfMessage(title + " successful.");

    await bfLoadDex();

    return true;

  } catch (error) {
    console.error(title, error);
    bfMessage(bfError(error));
    return false;

  } finally {
    bfBusy = false;
    await bfUpdateApprovals();
    await bfUpdateButtons();
  }
}


// ===================== BUY BIG =====================

async function bfBuy() {
  try {
    const value = bfEl("bfBuyAmount").value.trim();

    if (!bfValid(value) || Number(value) < 1) {
      throw new Error("Minimum buy amount is 1 USDT.");
    }

    const amount = bfParseUsdt(value);

    if (amount.gt(bfUsdtBalance)) {
      throw new Error("Insufficient USDT wallet balance.");
    }

    const allowance = await bfUsdt.allowance(
      user,
      BF_DEX_ADDRESS
    );

    if (allowance.lt(amount)) {
      throw new Error("Approve USDT first.");
    }

    const success = await bfSendTransaction(
      bfDex.buyWithUSDT(amount),
      "BIG Buy"
    );

    if (success) {
      bfEl("bfBuyAmount").value = "";
      bfUpdateBuyQuote();
      await bfUpdateApprovals();
      await bfUpdateButtons();
    }

  } catch (error) {
    bfMessage(bfError(error));
  }
}


// ===================== NORMAL SELL BIG =====================

async function bfSell() {
  try {
    const value = bfEl("bfSellAmount").value.trim();

    if (!bfValid(value)) {
      throw new Error("Enter BIG amount first.");
    }

    const amount = bfParseBig(value);

    if (amount.gt(bfBigBalance)) {
      throw new Error("Insufficient BIG wallet balance.");
    }

    if (amount.gt(bfRemaining)) {
      throw new Error("Exceeds remaining purchased BIG coins.");
    }

    const gross = amount
      .mul(bfPrice)
      .div(bfTokenUnit);

    if (gross.lt(500000)) {
      throw new Error("Minimum normal sell value is $0.50.");
    }

    const allowance = await bfBig.allowance(
      user,
      BF_DEX_ADDRESS
    );

    if (allowance.lt(amount)) {
      throw new Error("Approve BIG first.");
    }

    const success = await bfSendTransaction(
      bfDex.sellPurchasedCoins(amount),
      "Normal BIG Sell"
    );

    if (success) {
      bfEl("bfSellAmount").value = "";
      bfUpdateSellQuote();
      await bfUpdateApprovals();
      await bfUpdateButtons();
    }

  } catch (error) {
    bfMessage(bfError(error));
  }
}


// ===================== DAILY 1% SELL =====================

async function bfDailySell() {
  try {
    const remaining = await bfDex.getLastSellRemaining(user);

    if (!remaining.isZero()) {
      throw new Error("Daily sell cooldown is active.");
    }

    const amount = bfCalculateDailyAmount();

    if (amount.isZero()) {
      throw new Error("Daily sell is not available or daily limit exceeded.");
    }

    if (amount.gt(bfBigBalance)) {
      throw new Error("Insufficient BIG balance.");
    }

    const allowance = await bfBig.allowance(
      user,
      BF_DEX_ADDRESS
    );

    if (allowance.lt(amount)) {
      throw new Error("Approve BIG for Daily Sell first.");
    }

    await bfSendTransaction(
      bfDex.sellOnePercent(),
      "Daily 1% Sell"
    );

  } catch (error) {
    bfMessage(bfError(error));
  }
}


// ===================== COOLDOWN DISPLAY =====================

function bfUpdateCooldown() {
  const seconds = Math.max(0, bfCooldown);

  if (seconds === 0) {
    bfText("bfCooldown", "Available");
    return;
  }

  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;

  bfText(
    "bfCooldown",
    h + "h " + m + "m " + s + "s"
  );
}

function bfStartCooldownTimer() {
  if (bfCooldownTimer) {
    clearInterval(bfCooldownTimer);
  }

  bfCooldownTimer = setInterval(() => {
    if (bfCooldown > 0) {
      bfCooldown--;
      bfUpdateCooldown();

      if (bfCooldown === 0) {
        bfLoadDex().catch(console.error);
      }
    }
  }, 1000);
}


// ===================== ERROR HANDLER =====================

function bfError(error) {
  if (!error) return "Transaction failed.";

  if (
    error.code === 4001 ||
    error.code === "ACTION_REJECTED"
  ) {
    return "Transaction rejected in wallet.";
  }

  if (error.reason) return error.reason;

  if (error.error && error.error.message) {
    return error.error.message;
  }

  if (error.data && error.data.message) {
    return error.data.message;
  }

  return error.message || "Transaction failed.";
}


// ===================== INPUT EVENTS =====================

function bfBindEvents() {
  const buy = bfEl("bfBuyAmount");
  const sell = bfEl("bfSellAmount");

  if (!buy || !sell) {
    console.error("BIGFUND DEX HTML fields are missing.");
    return;
  }

  if (buy.dataset.bfBound === "yes") return;

  buy.dataset.bfBound = "yes";
  sell.dataset.bfBound = "yes";

  buy.addEventListener("input", async () => {
    bfUpdateBuyQuote();

    if (bfReady) {
      await bfUpdateApprovals();
      await bfUpdateButtons();
    }
  });

  sell.addEventListener("input", async () => {
    bfUpdateSellQuote();

    if (bfReady) {
      await bfUpdateApprovals();
      await bfUpdateButtons();
    }
  });

  bfEl("bfApproveUSDT").addEventListener("click", bfApproveUSDT);
  bfEl("bfApproveBIG").addEventListener("click", bfApproveBIG);
  bfEl("bfApproveDaily").addEventListener("click", bfApproveDaily);

  bfEl("bfBuyButton").addEventListener("click", bfBuy);
  bfEl("bfSellButton").addEventListener("click", bfSell);
  bfEl("bfDailySell").addEventListener("click", bfDailySell);
}


// ===================== USE YOUR EXISTING CONNECT BUTTON =====================

function bfAttachToExistingWalletButton() {
  const oldConnectWallet = window.connectWallet;

  if (typeof oldConnectWallet !== "function") {
    console.error("Existing connectWallet() function not found.");
    return;
  }

  // Preserve the original wallet connection.
  // Then initialize BIGFUND DEX using the same wallet.
  window.connectWallet = async function (...args) {
    try {
      await oldConnectWallet.apply(this, args);
      await connectBigfundDex();
    } catch (error) {
      console.error("Wallet / DEX connection:", error);
      bfMessage(bfError(error));
    }
  };
}


// ===================== START =====================

function bfStartDex() {
  bfBindEvents();
  bfStartCooldownTimer();
  bfAttachToExistingWalletButton();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bfStartDex);
} else {
  bfStartDex();
}


// ===================== WALLET / NETWORK CHANGE =====================

if (window.ethereum) {
  window.ethereum.on("accountsChanged", () => {
    bfReady = false;

    if (bfRefreshTimer) {
      clearInterval(bfRefreshTimer);
    }

    bfMessage("Wallet changed. Tap your existing Connect Wallet button again.");
    bfText("bfWallet", "Reconnect Wallet");
  });

  window.ethereum.on("chainChanged", () => {
    bfReady = false;

    if (bfRefreshTimer) {
      clearInterval(bfRefreshTimer);
    }

    bfMessage("Network changed. Reconnect using Polygon.");
  });
}






/* =========================================
   BIGFUND LIVE PRICE CHART
   Polygon + Ethers.js v5.7.2 + Chart.js
========================================= */

(async function initBigfundPriceChart() {

    const DEX_ADDRESS =
        "0x7575F5eE5bF836527BeD015Bfa985aDE3dD11458";

    const RPC_URL = "https://polygon-rpc.com";

    // Recent history scan.
    // Increase or use deployment block for full history.
    const HISTORY_BLOCKS = 50000;

    const canvas = document.getElementById("bfPriceChart");

    if (!canvas || typeof Chart === "undefined" ||
        typeof ethers === "undefined") {
        console.error("Chart.js or Ethers.js not loaded.");
        return;
    }

    const rpc = new ethers.providers.JsonRpcProvider(RPC_URL);

    const dex = new ethers.Contract(
        DEX_ADDRESS,
        [
            "function usdPrice() view returns(uint256)",
            "event TradePriceSnapshot(uint256 price,uint256 timestamp)"
        ],
        rpc
    );

    let selectedRange = 900;
    let allPrices = [];
    const seenEvents = new Set();

    const ctx = canvas.getContext("2d");

    const gradient = ctx.createLinearGradient(0, 0, 0, 160);

    gradient.addColorStop(
        0,
        "rgba(217,183,91,0.24)"
    );

    gradient.addColorStop(
        1,
        "rgba(217,183,91,0)"
    );

    const chart = new Chart(ctx, {

        type: "line",

        data: {
            labels: [],

            datasets: [{
                label: "BIG Price",

                data: [],

                borderColor: "#d9b75b",
                backgroundColor: gradient,

                borderWidth: 2,
                fill: true,

                tension: 0.3,

                pointRadius: 0,
                pointHoverRadius: 4,

                pointHoverBackgroundColor: "#f2d98b",
                pointHoverBorderColor: "#d9b75b"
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

                    backgroundColor: "#101722",

                    titleColor: "#d9b75b",

                    bodyColor: "#ffffff",

                    padding: 10,

                    displayColors: false,

                    callbacks: {

                        label: function(context) {

                            return "Price: $" +
                                Number(context.raw).toFixed(6);

                        }
                    }
                }
            },

            scales: {

                x: {

                    grid: {
                        display: false
                    },

                    ticks: {
                        color: "#8994a5",
                        maxTicksLimit: 5,
                        maxRotation: 0
                    },

                    border: {
                        display: false
                    }
                },

                y: {

                    position: "right",

                    grid: {
                        color: "rgba(255,255,255,0.06)"
                    },

                    ticks: {

                        color: "#aab3c0",

                        maxTicksLimit: 5,

                        callback: function(value) {

                            return "$" +
                                Number(value).toFixed(4);

                        }
                    },

                    border: {
                        display: false
                    }
                }
            }
        }
    });


    // =================================
    // DRAW CHART FOR SELECTED TIMEFRAME
    // =================================

    function drawChart() {

        const now = Math.floor(Date.now() / 1000);

        const cutoff = now - selectedRange;

        const filtered = allPrices.filter(
            item => item.time >= cutoff && item.time <= now
        );

        // Previous price as starting reference
        const previous = allPrices.filter(
            item => item.time < cutoff
        );

        if (previous.length) {

            const lastPrevious = previous[previous.length - 1];

            filtered.unshift({
                time: cutoff,
                price: lastPrevious.price
            });
        }

        chart.data.labels = filtered.map(item => {

            const date = new Date(item.time * 1000);

            if (selectedRange === 86400) {

                return date.toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit"
                });

            }

            return date.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit"
            });

        });

        chart.data.datasets[0].data =
            filtered.map(item => item.price);

        chart.update("none");
    }


    // =================================
    // ADD NEW PRICE
    // =================================

    function addPrice(price, timestamp, eventKey) {

        if (!Number.isFinite(price) ||
            !Number.isFinite(timestamp) ||
            price <= 0) return;

        if (eventKey) {

            if (seenEvents.has(eventKey)) return;

            seenEvents.add(eventKey);
        }

        allPrices.push({
            time: timestamp,
            price: price
        });

        allPrices.sort((a, b) => a.time - b.time);

        // Keep 48 hours of data in memory
        const cutoff =
            Math.floor(Date.now() / 1000) - 172800;

        allPrices = allPrices.filter(
            item => item.time >= cutoff
        );

        drawChart();
    }


    // =================================
    // TIMEFRAME BUTTONS
    // =================================

    document.querySelectorAll(".bf-tf").forEach(button => {

        button.addEventListener("click", function() {

            document.querySelectorAll(".bf-tf").forEach(btn => {
                btn.classList.remove("active");
            });

            this.classList.add("active");

            selectedRange = Number(this.dataset.range);

            drawChart();

        });

    });


    // =================================
    // LIVE EVENT LISTENER
    // =================================

    dex.on(
        "TradePriceSnapshot",
        (price, timestamp, event) => {

            const value = Number(
                ethers.utils.formatUnits(price, 6)
            );

            const time = Number(timestamp.toString());

            const key = event
                ? event.transactionHash + "-" + event.logIndex
                : "";

            addPrice(value, time, key);

            console.log("BIGFUND price:", value);

        }
    );


    // =================================
    // LOAD HISTORICAL EVENTS
    // =================================

    try {

        const latestBlock = await rpc.getBlockNumber();

        const fromBlock = Math.max(
            0,
            latestBlock - HISTORY_BLOCKS
        );

        for (
            let start = fromBlock;
            start <= latestBlock;
            start += 2000
        ) {

            const end = Math.min(
                start + 1999,
                latestBlock
            );

            const events = await dex.queryFilter(
                dex.filters.TradePriceSnapshot(),
                start,
                end
            );

            events.sort((a, b) =>
                a.blockNumber - b.blockNumber ||
                a.logIndex - b.logIndex
            );

            for (const event of events) {

                const price = Number(
                    ethers.utils.formatUnits(
                        event.args.price, 6
                    )
                );

                const timestamp = Number(
                    event.args.timestamp.toString()
                );

                addPrice(
                    price,
                    timestamp,
                    event.transactionHash + "-" + event.logIndex
                );
            }
        }

        // Initial current price if no events exist
        if (allPrices.length === 0) {

            const [price, block] = await Promise.all([

                dex.usdPrice(),

                rpc.getBlock("latest")

            ]);

            addPrice(
                Number(
                    ethers.utils.formatUnits(price, 6)
                ),
                block.timestamp
            );
        }

        drawChart();

        console.log("BIGFUND price chart ready.");

    } catch (error) {

        console.error(
            "BIGFUND chart loading error:",
            error
        );

    }

})();
