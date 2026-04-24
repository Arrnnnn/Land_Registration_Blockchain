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
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Link
} from '@mui/material';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import VerifiedIcon from '@mui/icons-material/Verified';
import SellIcon from '@mui/icons-material/Sell';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';

// Import ABI
import LandRegistryABI from './contracts/LandRegistry.json';

// Contract constants
const CONTRACT_ADDRESS = '0x5FbDB2315678afecb367f032d93F642f64180aa3';

// Helper function to format IPFS links correctly
const formatIPFSLink = (ipfsHash) => {
  if (!ipfsHash || ipfsHash === '' || ipfsHash === 'undefined') return null;
  
  // Clean the hash (remove any 'ipfs://' prefix if present)
  let cleanHash = ipfsHash;
  if (cleanHash.startsWith('ipfs://')) {
    cleanHash = cleanHash.substring(7);
  }
  
  // Return direct link to the IPFS content
  return `https://ipfs.io/ipfs/${cleanHash}`;
};

// Function to check if a document hash is valid
const isValidDocument = (hash) => {
  return hash && hash !== '' && hash !== 'undefined' && hash.length > 5;
};

function App() {
  const [account, setAccount] = useState('');
  const [contract, setContract] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isInspector, setIsInspector] = useState(false);
  const [activeTab, setActiveTab] = useState(0);
  const [assignedLands, setAssignedLands] = useState([]);
  const [verifiedLands, setVerifiedLands] = useState([]);
  const [landHistory, setLandHistory] = useState([]);
  const [selectedLand, setSelectedLand] = useState(null);
  const [showHistoryDialog, setShowHistoryDialog] = useState(false);

  useEffect(() => {
    if (error || success) {
      const timer = setTimeout(() => {
        setError('');
        setSuccess('');
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [error, success]);

  useEffect(() => {
    if (contract && isInspector) {
      loadAssignedLands();
      // Set up event listeners for live updates
      setupEventListeners();
    }
  }, [contract, isInspector]);

  useEffect(() => {
    if (contract && account) {
      console.log('Contract and account available in useEffect, calling checkInspectorStatus');
      checkInspectorStatus();
    }
  }, [contract, account]);

  const setupEventListeners = () => {
    if (!contract) return;

    // Listen for land verification events
    contract.on('LandVerified', (landId, inspector) => {
      if (inspector.toLowerCase() === account.toLowerCase()) {
        loadAssignedLands(); // Reload lands after verification
      }
    });

    // Listen for land sale status changes
    contract.on('LandForSale', (landId) => {
      loadAssignedLands(); // Reload to update sale status
    });

    // Listen for land transfers
    contract.on('LandTransferred', (landId, from, to, price) => {
      loadAssignedLands(); // Reload to update ownership
    });

    return () => {
      contract.removeAllListeners();
    };
  };

  const loadAssignedLands = async () => {
    if (!contract || !account) return;
    try {
      setLoading(true);
      console.log('Loading lands for inspector:', account);
      
      try {
        // First check if there are any lands
        const totalLands = await contract.totalLands();
        console.log('Total lands in the system:', totalLands.toString());
        
        // Get assigned lands for the inspector (unverified)
        const lands = await contract.getInspectorLands(account);
        console.log('Assigned lands (unverified):', lands);
        
        // Load both unverified and verified lands
        await Promise.all([
          loadUnverifiedLands(lands),
          loadVerifiedLands()
        ]);
      } catch (err) {
        console.error('Error in getInspectorLands:', err);
        setError('Failed to load assigned lands: ' + err.message);
      }
    } catch (err) {
      console.error('Error loading assigned lands:', err);
      setError('Failed to load assigned lands: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadUnverifiedLands = async (lands) => {
    if (lands.length === 0) {
      console.log('No unverified lands assigned to this inspector');
      setAssignedLands([]);
      return;
    }
    
    const provider = await contract.runner.provider;
    
    const landsData = await Promise.all(
      lands.map(async (landId) => {
        console.log('Processing unverified land ID:', landId.toString());
        return await getLandDetails(landId, provider);
      })
    );
    
    setAssignedLands(landsData);
  };

  const loadVerifiedLands = async () => {
    try {
      const totalLands = await contract.totalLands();
      const inspectorDistrict = await contract.getInspectorDistrict(account);
      console.log('Inspector district:', inspectorDistrict);
      
      const verifiedLandsArray = [];
      const provider = await contract.runner.provider;
      
      // Check all lands to find ones verified by this inspector
      for (let i = 1; i <= totalLands; i++) {
        const land = await contract.lands(i);
        // Include lands that are in the inspector's district and are verified
        if (land.location.district === inspectorDistrict && 
            land.isVerified && 
            land.assignedInspector.toLowerCase() === account.toLowerCase()) {
          console.log('Found verified land:', i);
          const landDetails = await getLandDetails(i, provider);
          verifiedLandsArray.push(landDetails);
        }
      }
      
      console.log('Verified lands:', verifiedLandsArray.length);
      setVerifiedLands(verifiedLandsArray);
    } catch (err) {
      console.error('Error loading verified lands:', err);
    }
  };

  const getLandDetails = async (landId, provider) => {
    const land = await contract.lands(landId);
    const events = await contract.queryFilter(
      contract.filters.LandRegistered(landId)
    );
    
    let registrationBlock = null;
    if (events.length > 0) {
      registrationBlock = await provider.getBlock(events[0].blockNumber);
    }

    // Get transfer history
    const transferEvents = await contract.queryFilter(
      contract.filters.LandTransferred(landId)
    );

    const history = await Promise.all(
      transferEvents.map(async (event) => {
        const block = await provider.getBlock(event.blockNumber);
        return {
          from: event.args.from,
          to: event.args.to,
          price: event.args.price.toString(),
          date: new Date(Number(block.timestamp) * 1000).toLocaleString()
        };
      })
    );

    return {
      id: landId.toString(),
      location: {
        state: land.location.state,
        district: land.location.district,
        taluk: land.location.taluk
      },
      area: land.area.toString(),
      price: land.price.toString(),
      owner: land.owner,
      isVerified: land.isVerified,
      isForSale: land.isForSale,
      ownerName: land.ownerName,
      registrationDate: registrationBlock 
        ? new Date(Number(registrationBlock.timestamp) * 1000).toLocaleString()
        : 'Unknown',
      documents: {
        ownership: land.ownershipDoc,
        aadhar: land.aadharCard,
        pan: land.panCard,
        revenue: land.revenueDoc
      },
      history: history
    };
  };

  const handleVerifyLand = async (landId) => {
    if (!contract) return;
    try {
      setLoading(true);
      const tx = await contract.verifyLand(landId);
      await tx.wait();
      setSuccess('Land verified successfully');
      loadAssignedLands();
    } catch (err) {
      console.error('Error verifying land:', err);
      setError('Failed to verify land');
    } finally {
      setLoading(false);
    }
  };

  const handleViewHistory = (land) => {
    setSelectedLand(land);
    setShowHistoryDialog(true);
  };

  const handleTabChange = (event, newValue) => {
    setActiveTab(newValue);
  };

  const renderLandHistory = () => {
    if (!selectedLand) return null;

    return (
      <Dialog 
        open={showHistoryDialog} 
        onClose={() => setShowHistoryDialog(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          Land History - ID: {selectedLand.id}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ mb: 3 }}>
            <Typography variant="subtitle1" gutterBottom>
              Registration Details:
            </Typography>
            <Typography variant="body2">
              Date: {selectedLand.registrationDate}
            </Typography>
            <Typography variant="body2">
              Original Owner: {selectedLand.ownerName}
            </Typography>
          </Box>

          <Typography variant="subtitle1" gutterBottom>
            Transfer History:
          </Typography>
          {selectedLand.history.length > 0 ? (
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>From</TableCell>
                    <TableCell>To</TableCell>
                    <TableCell>Price (ETH)</TableCell>
                    <TableCell>Date</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {selectedLand.history.map((transfer, index) => (
                    <TableRow key={index}>
                      <TableCell>{transfer.from}</TableCell>
                      <TableCell>{transfer.to}</TableCell>
                      <TableCell>{transfer.price}</TableCell>
                      <TableCell>{transfer.date}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          ) : (
            <Typography variant="body2">No transfers yet</Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowHistoryDialog(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    );
  };

  const renderAssignedLands = () => (
    <TableContainer component={Paper}>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Land ID</TableCell>
            <TableCell>Location</TableCell>
            <TableCell>Owner</TableCell>
            <TableCell>Status</TableCell>
            <TableCell>Documents</TableCell>
            <TableCell>Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {assignedLands.map((land) => (
            <TableRow key={land.id}>
              <TableCell>{land.id}</TableCell>
              <TableCell>
                {`${land.location.state}, ${land.location.district}, ${land.location.taluk}`}
              </TableCell>
              <TableCell>
                <Typography variant="body2" gutterBottom>
                  {land.ownerName}
                </Typography>
                <Typography variant="caption" color="textSecondary">
                  {land.owner}
                </Typography>
              </TableCell>
              <TableCell>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {land.isVerified ? (
                    <Chip
                      icon={<VerifiedIcon />}
                      label="Verified"
                      color="success"
                      size="small"
                    />
                  ) : (
                    <Chip
                      label="Pending Verification"
                      color="warning"
                      size="small"
                    />
                  )}
                  {land.isForSale && (
                    <Chip
                      icon={<SellIcon />}
                      label="For Sale"
                      color="info"
                      size="small"
                    />
                  )}
                </Box>
              </TableCell>
              <TableCell>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {land.documents.ownership && isValidDocument(land.documents.ownership) && (
                    <Button 
                      variant="outlined" 
                      size="small" 
                      component="a" 
                      href={formatIPFSLink(land.documents.ownership)}
                      target="_blank"
                      sx={{ textTransform: 'none', justifyContent: 'flex-start' }}
                    >
                      Ownership Document
                    </Button>
                  )}
                  {land.documents.aadhar && isValidDocument(land.documents.aadhar) && (
                    <Button 
                      variant="outlined" 
                      size="small" 
                      component="a" 
                      href={formatIPFSLink(land.documents.aadhar)}
                      target="_blank"
                      sx={{ textTransform: 'none', justifyContent: 'flex-start' }}
                    >
                      Aadhar Card
                    </Button>
                  )}
                  {land.documents.pan && isValidDocument(land.documents.pan) && (
                    <Button 
                      variant="outlined" 
                      size="small" 
                      component="a" 
                      href={formatIPFSLink(land.documents.pan)}
                      target="_blank"
                      sx={{ textTransform: 'none', justifyContent: 'flex-start' }}
                    >
                      PAN Card
                    </Button>
                  )}
                  {land.documents.revenue && isValidDocument(land.documents.revenue) && (
                    <Button 
                      variant="outlined" 
                      size="small" 
                      component="a" 
                      href={formatIPFSLink(land.documents.revenue)}
                      target="_blank"
                      sx={{ textTransform: 'none', justifyContent: 'flex-start' }}
                    >
                      Revenue Document
                    </Button>
                  )}
                </Box>
              </TableCell>
              <TableCell>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {!land.isVerified && (
                    <Button
                      variant="contained"
                      color="primary"
                      size="small"
                      onClick={() => handleVerifyLand(land.id)}
                      disabled={loading}
                    >
                      Verify Land
                    </Button>
                  )}
                  <Button
                    variant="outlined"
                    size="small"
                    startIcon={<SwapHorizIcon />}
                    onClick={() => handleViewHistory(land)}
                  >
                    View History
                  </Button>
                </Box>
              </TableCell>
            </TableRow>
          ))}
          {assignedLands.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} align="center">
                No lands assigned for verification
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );

  const renderVerifiedLands = () => (
    <TableContainer component={Paper}>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Land ID</TableCell>
            <TableCell>Location</TableCell>
            <TableCell>Owner</TableCell>
            <TableCell>Status</TableCell>
            <TableCell>Documents</TableCell>
            <TableCell>Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {verifiedLands.map((land) => (
            <TableRow key={land.id}>
              <TableCell>{land.id}</TableCell>
              <TableCell>
                {`${land.location.state}, ${land.location.district}, ${land.location.taluk}`}
              </TableCell>
              <TableCell>
                <Typography variant="body2" gutterBottom>
                  {land.ownerName}
                </Typography>
                <Typography variant="caption" color="textSecondary">
                  {land.owner}
                </Typography>
              </TableCell>
              <TableCell>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Chip
                    icon={<VerifiedIcon />}
                    label="Verified"
                    color="success"
                    size="small"
                  />
                  {land.isForSale && (
                    <Chip
                      icon={<SellIcon />}
                      label="For Sale"
                      color="info"
                      size="small"
                    />
                  )}
                </Box>
              </TableCell>
              <TableCell>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {land.documents.ownership && isValidDocument(land.documents.ownership) && (
                    <Button 
                      variant="outlined" 
                      size="small" 
                      component="a" 
                      href={formatIPFSLink(land.documents.ownership)}
                      target="_blank"
                      sx={{ textTransform: 'none', justifyContent: 'flex-start' }}
                    >
                      Ownership Document
                    </Button>
                  )}
                  {land.documents.aadhar && isValidDocument(land.documents.aadhar) && (
                    <Button 
                      variant="outlined" 
                      size="small" 
                      component="a" 
                      href={formatIPFSLink(land.documents.aadhar)}
                      target="_blank"
                      sx={{ textTransform: 'none', justifyContent: 'flex-start' }}
                    >
                      Aadhar Card
                    </Button>
                  )}
                  {land.documents.pan && isValidDocument(land.documents.pan) && (
                    <Button 
                      variant="outlined" 
                      size="small" 
                      component="a" 
                      href={formatIPFSLink(land.documents.pan)}
                      target="_blank"
                      sx={{ textTransform: 'none', justifyContent: 'flex-start' }}
                    >
                      PAN Card
                    </Button>
                  )}
                  {land.documents.revenue && isValidDocument(land.documents.revenue) && (
                    <Button 
                      variant="outlined" 
                      size="small" 
                      component="a" 
                      href={formatIPFSLink(land.documents.revenue)}
                      target="_blank"
                      sx={{ textTransform: 'none', justifyContent: 'flex-start' }}
                    >
                      Revenue Document
                    </Button>
                  )}
                </Box>
              </TableCell>
              <TableCell>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Button
                    variant="outlined"
                    size="small"
                    startIcon={<SwapHorizIcon />}
                    onClick={() => handleViewHistory(land)}
                  >
                    View History
                  </Button>
                </Box>
              </TableCell>
            </TableRow>
          ))}
          {verifiedLands.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} align="center">
                No verified lands found
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );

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
      console.log('Connected account:', account);

      // Create ethers provider and contract instance
      const provider = new BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      console.log('Signer address:', await signer.getAddress());
      
      // Get the network to verify we're on Hardhat
      const network = await provider.getNetwork();
      console.log('Connected to network:', {
        name: network.name,
        chainId: network.chainId
      });
      
      // Create contract instance
      console.log('Creating contract instance at address:', CONTRACT_ADDRESS);
      const landRegistryContract = new Contract(CONTRACT_ADDRESS, LandRegistryABI.abi, signer);
      
      // Verify contract is deployed
      try {
        const govOfficial = await landRegistryContract.GOVERNMENT_OFFICIAL();
        console.log('Government official address:', govOfficial);
      } catch (err) {
        console.error('Error accessing contract:', err);
        setError('Error connecting to smart contract. Please verify the contract is deployed and you are on the correct network.');
        return;
      }
      
      setContract(landRegistryContract);
      await checkInspectorStatus();
    } catch (err) {
      console.error('Connection error:', err);
      setError('Failed to connect wallet: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const checkInspectorStatus = async () => {
    console.log('checkInspectorStatus called', { contract: !!contract, account });
    if (!contract || !account) {
      console.log('Early return: contract or account missing');
      return;
    }
    
    try {
      console.log('Checking inspector status for:', account);
      
      // First verify we can call contract methods
      try {
        const govOfficial = await contract.GOVERNMENT_OFFICIAL();
        console.log('Contract verification - Government official:', govOfficial);
      } catch (err) {
        console.error('Contract method call failed:', err);
        setError('Error accessing smart contract methods');
        return;
      }
      
      // Get inspector details
      console.log('About to call landInspectors with account:', account);
      const inspector = await contract.landInspectors(account);
      console.log('Raw inspector details:', inspector);
      
      // Log each field of the inspector struct
      console.log('Inspector details:', {
        address: inspector.inspectorAddress,
        name: inspector.name,
        isActive: inspector.isActive,
        district: inspector.district
      });
      
      if (inspector && inspector.isActive) {
        console.log('Inspector is active');
        setIsInspector(true);
        await loadAssignedLands();
      } else {
        console.log('Not an active inspector. Details:', {
          hasInspectorData: !!inspector,
          isActive: inspector?.isActive
        });
        setIsInspector(false);
        setError('Access denied. This wallet is not registered as a Land Inspector. Please contact the government official to get inspector access.');
      }
    } catch (err) {
      console.error('Error checking inspector status:', err);
      setError('Failed to verify inspector status: ' + err.message);
      setIsInspector(false);
    }
  };

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Typography variant="h4" gutterBottom align="center">
        Land Inspector Portal
      </Typography>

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
      {!account ? (
        <Box sx={{ textAlign: 'center', my: 4 }}>
          <Typography variant="h6" gutterBottom>
            Connect your wallet to access the inspector portal
          </Typography>
          <Button 
            variant="contained" 
            color="primary" 
            startIcon={<AccountBalanceWalletIcon />}
            onClick={connectWallet}
            disabled={loading}
            sx={{ mt: 2 }}
          >
            Connect Wallet
          </Button>
        </Box>
      ) : !isInspector ? (
        <Box sx={{ textAlign: 'center', my: 4, p: 3, bgcolor: '#f9f9f9', borderRadius: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
            <Box sx={{ 
              bgcolor: '#e53935', 
              color: 'white', 
              borderRadius: '50%', 
              width: 60, 
              height: 60, 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center' 
            }}>
              <VerifiedIcon fontSize="large" />
            </Box>
          </Box>
          <Typography variant="h5" color="error" gutterBottom>
            Access Denied
          </Typography>
          <Typography variant="body1">
            This wallet is not registered as a Land Inspector. Please contact the government official to get inspector access.
          </Typography>
          <Box sx={{ mt: 3 }}>
            <Button 
              variant="outlined" 
              color="primary" 
              onClick={checkInspectorStatus}
              disabled={loading}
            >
              Debug: Check Inspector Status
            </Button>
          </Box>
        </Box>
      ) : (
        <Box sx={{ mt: 4 }}>
          <Tabs value={activeTab} onChange={handleTabChange} aria-label="basic tabs example">
            <Tab label="Assigned Lands" />
            <Tab label="Verified Lands" />
          </Tabs>
          {activeTab === 0 && renderAssignedLands()}
          {activeTab === 1 && renderVerifiedLands()}
        </Box>
      )}
      {renderLandHistory()}
    </Container>
  );
}

export default App;
