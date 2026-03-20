const CONFIG = {
    // Chrom settings -----------------
    chrome: {
        executablePath: 'C:\\Users\\ASUS\\AppData\\Local\\Google\\Chrome\\Application\\chrome.exe',
        userDataDir: 'C:\\Users\\ASUS\\AppData\\Local\\Google\\Chrome\\User Data',
        profileDir: 'Profile 13', //PWA Research profile
        protocolTimeout: 120000, // 2 mins timeout for slow pages
        headless: false,
    }
},

// Output settings --------------
output = {
    dir: '/results',
    csv: '/results/pwa_research_data.csv',
    uiPort: 3000,
},

// Test settings ---------------
