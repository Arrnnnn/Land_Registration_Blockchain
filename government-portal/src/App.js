import React, { useState, useEffect } from 'react';
import { BrowserProvider, Contract } from 'ethers';
import {
  Container,
  Typography,
  Box,
  Button,
  Alert,
  CircularProgress,
  Paper,
  Tabs,
  Tab,
  TextField,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Grid,
  Chip
} from '@mui/material';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';

// Import ABI
import LandRegistryABI from './contracts/LandRegistry.json';

// Add the missing function to the ABI
const extendedABI = [...LandRegistryABI.abi];
extendedABI.push({
  "inputs": [
    {
      "internalType": "address",
      "name": "_inspector",
      "type": "address"
    }
  ],
  "name": "removeLandInspector",
  "outputs": [],
  "stateMutability": "nonpayable",
  "type": "function"
});

// Helper function to format IPFS links correctly
const formatIPFSLink = (ipfsHash) => {
  if (!ipfsHash) return '#';
  
  // Clean the hash (remove any 'ipfs://' prefix if present)
  let cleanHash = ipfsHash;
  if (cleanHash.startsWith('ipfs://')) {
    cleanHash = cleanHash.substring(7);
  }
  
  // Use dweb.link gateway which has better reliability
  return `https://dweb.link/ipfs/${cleanHash}`;
  
  // Alternative gateways:
  // return `https://cloudflare-ipfs.com/ipfs/${cleanHash}`;
  // return `https://ipfs.io/ipfs/${cleanHash}`;
  // return `https://gateway.pinata.cloud/ipfs/${cleanHash}`;
};

// Contract constants
const CONTRACT_ADDRESS = '0x5FbDB2315678afecb367f032d93F642f64180aa3';
const GOVERNMENT_OFFICIAL = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';

function App() {
  const [account, setAccount] = useState('');
  const [contract, setContract] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isGovernmentOfficial, setIsGovernmentOfficial] = useState(false);
  const [activeTab, setActiveTab] = useState(0);
  const [inspectorAddress, setInspectorAddress] = useState('');
  const [inspectorDistrict, setInspectorDistrict] = useState('');
  const [inspectorName, setInspectorName] = useState('');
  const [transactions, setTransactions] = useState([]);
  const [inspectors, setInspectors] = useState([]);
  const [pendingVerifications, setPendingVerifications] = useState([]);
  const [verifiedLands, setVerifiedLands] = useState([]);
  const [landTransactions, setLandTransactions] = useState([]);

  useEffect(() => {
    // Clear messages after 5 seconds
    if (error || success) {
      const timer = setTimeout(() => {
        setError('');
        setSuccess('');
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [error, success]);

  useEffect(() => {
    if (contract && isGovernmentOfficial) {
      loadInspectors();
      if (activeTab === 1) {
        loadLandTransactions();
      } else if (activeTab === 3) {
        loadInspectorProcess();
      }
    }
  }, [contract, isGovernmentOfficial, activeTab]);

  const connectWallet = async () => {
    if (!window.ethereum) {
      setError('Please install MetaMask to use this application');
      return;
    }

    try {
      setLoading(true);
      setError('');
      setSuccess('');

      // Request account access
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
      const account = accounts[0];
      setAccount(account);

      // Check if connected account is government official
      setIsGovernmentOfficial(account.toLowerCase() === GOVERNMENT_OFFICIAL.toLowerCase());

      // Initialize contract
      await initializeContract();

    } catch (err) {
      console.error('Connection error:', err);
      setError('Failed to connect wallet');
    } finally {
      setLoading(false);
    }
  };

  const initializeContract = async () => {
    try {
      const provider = new BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contractInstance = new Contract(
        CONTRACT_ADDRESS,
        extendedABI,
        signer
      );
      console.log('Contract initialized:', contractInstance);
      setContract(contractInstance);

      // Test contract connection
      const totalLands = await contractInstance.totalLands();
      console.log('Total lands:', totalLands.toString());
    } catch (err) {
      console.error('Error initializing contract:', err);
      setError('Failed to initialize contract');
    }
  };

  const loadInspectors = async () => {
    if (!contract) return;
    try {
      // Get all inspector events
      const filter = contract.filters.InspectorAdded();
      const events = await contract.queryFilter(filter);
      
      // Get unique inspector addresses (to prevent duplicates)
      const uniqueAddresses = [...new Set(events.map(event => event.args.inspector.toLowerCase()))];
      console.log('Unique inspector addresses:', uniqueAddresses);
      
      // Get details for each inspector
      const inspectorDetails = await Promise.all(
        uniqueAddresses.map(async (address) => {
          const inspector = await contract.landInspectors(address);
          return {
            address: address,
            name: inspector.name,
            district: inspector.district,
            isActive: inspector.isActive
          };
        })
      );

      // Filter only active inspectors
      setInspectors(inspectorDetails.filter(inspector => inspector.isActive));
    } catch (err) {
      console.error('Error loading inspectors:', err);
      setError('Failed to load inspectors');
    }
  };

  const handleAddInspector = async () => {
    if (!contract) {
      setError('Contract not initialized');
      return;
    }

    try {
      setLoading(true);
      setError('');
      setSuccess('');

      // First, check if the inspector already exists
      const inspector = await contract.landInspectors(inspectorAddress);
      console.log('Existing inspector:', inspector);

      if (inspector && inspector.isActive) {
        setError('Inspector already exists');
        return;
      }

      // Normalize district name
      const normalizedDistrict = inspectorDistrict.toLowerCase().trim();

      console.log('Adding inspector:', {
        address: inspectorAddress,
        name: inspectorName,
        district: normalizedDistrict
      });

      // Add inspector
      const tx = await contract.addLandInspector(
        inspectorAddress,
        inspectorName,
        normalizedDistrict
      );

      console.log('Transaction sent:', tx.hash);
      const receipt = await tx.wait();
      console.log('Transaction confirmed:', receipt);

      // Verify inspector was added
      const newInspector = await contract.landInspectors(inspectorAddress);
      console.log('New inspector details:', newInspector);

      setSuccess('Inspector added successfully');
      setInspectorAddress('');
      setInspectorName('');
      setInspectorDistrict('');
      
      // Reload inspectors list
      await loadInspectors();
    } catch (err) {
      console.error('Error adding inspector:', err);
      setError(err.message || 'Failed to add inspector');
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveInspector = async (inspectorAddress) => {
    if (!contract) {
      setError('Contract not initialized');
      return;
    }

    try {
      setLoading(true);
      
      // First, get the inspector's current status
      const inspector = await contract.landInspectors(inspectorAddress);
      if (!inspector.isActive) {
        setError('Inspector is already inactive');
        return;
      }

      // Remove inspector
      const tx = await contract.removeLandInspector(inspectorAddress);
      await tx.wait();

      setSuccess('Inspector removed successfully');
      await loadInspectors(); // Refresh the list
    } catch (err) {
      console.error('Error removing inspector:', err);
      setError(err.message || 'Failed to remove inspector');
    } finally {
      setLoading(false);
    }
  };

  const loadLandTransactions = async () => {
    if (!contract) return;
    try {
      setLoading(true);
      
      // Get all land registration events
      const registerFilter = contract.filters.LandRegistered();
      const registerEvents = await contract.queryFilter(registerFilter);
      
      // Get all land transfer events
      const transferFilter = contract.filters.LandTransferred();
      const transferEvents = await contract.queryFilter(transferFilter);
      
      // Combine and process all events
      const allTransactions = [
        ...registerEvents.map(event => ({
          type: 'Registration',
          landId: event.args.landId.toString(),
          owner: event.args.owner,
          blockNumber: event.blockNumber,
          state: event.args.state,
          district: event.args.district
        })),
        ...transferEvents.map(event => ({
          type: 'Transfer',
          landId: event.args.landId.toString(),
          from: event.args.from,
          to: event.args.to,
          price: event.args.price.toString(),
          blockNumber: event.blockNumber
        }))
      ];

      // Sort by block number (descending)
      allTransactions.sort((a, b) => b.blockNumber - a.blockNumber);
      
      // Get block timestamps
      const provider = await contract.runner.provider;
      const timestamps = await Promise.all(
        allTransactions.map(async (tx) => {
          const block = await provider.getBlock(tx.blockNumber);
          return block.timestamp;
        })
      );

      // Add timestamps to transactions
      const transactionsWithTime = allTransactions.map((tx, index) => ({
        ...tx,
        date: new Date(Number(timestamps[index]) * 1000).toLocaleString()
      }));

      setLandTransactions(transactionsWithTime);
    } catch (err) {
      console.error('Error loading transactions:', err);
      setError('Failed to load transactions');
    } finally {
      setLoading(false);
    }
  };

  const loadInspectorProcess = async () => {
    if (!contract) return;
    try {
      setLoading(true);
      
      // Get total lands
      const totalLands = await contract.totalLands();
      
      const pending = [];
      const verified = [];
      
      // Iterate through all lands
      for (let i = 1; i <= Number(totalLands); i++) {
        const land = await contract.lands(i);
        if (land.assignedInspector !== '0x0000000000000000000000000000000000000000') {
          const landData = {
            id: i,
            location: {
              state: land.location.state,
              district: land.location.district,
              taluk: land.location.taluk
            },
            owner: land.owner,
            inspector: land.assignedInspector,
            isVerified: land.isVerified,
            registrationDate: new Date(Number(land.registrationDate) * 1000).toLocaleString()
          };
          
          if (land.isVerified) {
            verified.push(landData);
          } else {
            pending.push(landData);
          }
        }
      }
      
      setPendingVerifications(pending);
      setVerifiedLands(verified);
    } catch (err) {
      console.error('Error loading inspector process:', err);
      setError('Failed to load inspector process data');
    } finally {
      setLoading(false);
    }
  };

  const handleTabChange = (event, newValue) => {
    setActiveTab(newValue);
  };

  const renderInspectorsList = () => (
    <TableContainer component={Paper}>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Address</TableCell>
            <TableCell>Name</TableCell>
            <TableCell>District</TableCell>
            <TableCell>Status</TableCell>
            <TableCell>Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {inspectors.map((inspector) => (
            <TableRow key={inspector.address}>
              <TableCell>{inspector.address}</TableCell>
              <TableCell>{inspector.name}</TableCell>
              <TableCell>{inspector.district}</TableCell>
              <TableCell>{inspector.isActive ? 'Active' : 'Inactive'}</TableCell>
              <TableCell>
                <Button
                  variant="contained"
                  color="error"
                  size="small"
                  onClick={() => handleRemoveInspector(inspector.address)}
                >
                  Remove
                </Button>
              </TableCell>
            </TableRow>
          ))}
          {inspectors.length === 0 && (
            <TableRow>
              <TableCell colSpan={5} align="center">
                No inspectors found
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );

  const renderInspectorProcess = () => {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>
            Pending Verifications
          </Typography>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Land ID</TableCell>
                  <TableCell>Location</TableCell>
                  <TableCell>Owner</TableCell>
                  <TableCell>Inspector</TableCell>
                  <TableCell>Registration Date</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {pendingVerifications.map((land) => (
                  <TableRow key={land.id}>
                    <TableCell>{land.id}</TableCell>
                    <TableCell>
                      {`${land.location.state}, ${land.location.district}, ${land.location.taluk}`}
                    </TableCell>
                    <TableCell>{land.owner}</TableCell>
                    <TableCell>{land.inspector}</TableCell>
                    <TableCell>{land.registrationDate}</TableCell>
                  </TableRow>
                ))}
                {pendingVerifications.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} align="center">
                      No pending verifications
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>

        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>
            Verified Lands
          </Typography>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Land ID</TableCell>
                  <TableCell>Location</TableCell>
                  <TableCell>Owner</TableCell>
                  <TableCell>Inspector</TableCell>
                  <TableCell>Registration Date</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {verifiedLands.map((land) => (
                  <TableRow key={land.id}>
                    <TableCell>{land.id}</TableCell>
                    <TableCell>
                      {`${land.location.state}, ${land.location.district}, ${land.location.taluk}`}
                    </TableCell>
                    <TableCell>{land.owner}</TableCell>
                    <TableCell>{land.inspector}</TableCell>
                    <TableCell>{land.registrationDate}</TableCell>
                  </TableRow>
                ))}
                {verifiedLands.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} align="center">
                      No verified lands
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      </Box>
    );
  };

  const renderLandTransactions = () => {
    return (
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Type</TableCell>
              <TableCell>Land ID</TableCell>
              <TableCell>From</TableCell>
              <TableCell>To</TableCell>
              <TableCell>Details</TableCell>
              <TableCell>Date</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {landTransactions.map((tx, index) => (
              <TableRow key={index}>
                <TableCell>
                  <Chip
                    label={tx.type}
                    color={tx.type === 'Registration' ? 'primary' : 'secondary'}
                    size="small"
                  />
                </TableCell>
                <TableCell>{tx.landId}</TableCell>
                <TableCell>
                  {tx.type === 'Registration' ? '-' : tx.from}
                </TableCell>
                <TableCell>
                  {tx.type === 'Registration' ? tx.owner : tx.to}
                </TableCell>
                <TableCell>
                  {tx.type === 'Registration'
                    ? `${tx.state}, ${tx.district}`
                    : `${tx.price} ETH`}
                </TableCell>
                <TableCell>{tx.date}</TableCell>
              </TableRow>
            ))}
            {landTransactions.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} align="center">
                  No transactions found
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    );
  };

  // Render content based on connection and official status
  const renderContent = () => {
    if (!account) {
      return (
        <Paper 
          elevation={3} 
          sx={{ 
            p: 4, 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center',
            gap: 2,
            maxWidth: 400,
            mx: 'auto',
            mt: 4
          }}
        >
          <AccountBalanceIcon sx={{ fontSize: 60, color: 'primary.main' }} />
          <Typography variant="h5" gutterBottom>
            Government Official Portal
          </Typography>
          <Typography variant="body1" align="center" sx={{ mb: 2 }}>
            Connect your wallet to manage land registry system
          </Typography>
          <Button
            variant="contained"
            color="primary"
            size="large"
            startIcon={<AccountBalanceWalletIcon />}
            onClick={connectWallet}
            disabled={loading}
          >
            {loading ? <CircularProgress size={24} /> : 'Connect Wallet'}
          </Button>
        </Paper>
      );
    }

    if (!isGovernmentOfficial) {
      return (
        <Paper 
          elevation={3} 
          sx={{ 
            p: 4, 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center',
            gap: 2,
            maxWidth: 400,
            mx: 'auto',
            mt: 4
          }}
        >
          <Typography variant="h5" color="error" gutterBottom>
            Access Denied
          </Typography>
          <Typography variant="body1" align="center">
            Only the government official can access this portal.
          </Typography>
        </Paper>
      );
    }

    return (
      <Box sx={{ width: '100%', mt: 4 }}>
        <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
          <Tabs value={activeTab} onChange={handleTabChange}>
            <Tab label="Assign Inspectors" />
            <Tab label="Land Transactions" />
            <Tab label="Inspectors Overview" />
            <Tab label="Inspector Process" />
          </Tabs>
        </Box>

        {activeTab === 0 && (
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <Paper sx={{ p: 3 }}>
                <Typography variant="h6" gutterBottom>
                  Add New Inspector
                </Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <TextField
                    label="Inspector Address"
                    value={inspectorAddress}
                    onChange={(e) => setInspectorAddress(e.target.value)}
                    fullWidth
                  />
                  <TextField
                    label="Inspector Name"
                    value={inspectorName}
                    onChange={(e) => setInspectorName(e.target.value)}
                    fullWidth
                  />
                  <TextField
                    label="District"
                    value={inspectorDistrict}
                    onChange={(e) => setInspectorDistrict(e.target.value)}
                    fullWidth
                    helperText="Use lowercase letters (e.g., 'mumbai')"
                  />
                  <Button
                    variant="contained"
                    onClick={handleAddInspector}
                    disabled={loading}
                  >
                    Add Inspector
                  </Button>
                </Box>
              </Paper>
            </Grid>
          </Grid>
        )}

        {activeTab === 1 && renderLandTransactions()}
        {activeTab === 2 && renderInspectorsList()}
        {activeTab === 3 && renderInspectorProcess()}
      </Box>
    );
  };

  return (
    <Container maxWidth="lg" sx={{ mt: 4 }}>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      {success && (
        <Alert severity="success" sx={{ mb: 2 }}>
          {success}
        </Alert>
      )}
      {renderContent()}
    </Container>
  );
}

export default App;
