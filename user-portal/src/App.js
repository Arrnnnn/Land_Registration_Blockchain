import React, { useState, useEffect } from 'react';
import { BrowserProvider, Contract, formatEther, parseEther, id } from 'ethers';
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
  Grid,
  Card,
  CardContent,
  Link,
  Chip
} from '@mui/material';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import HomeIcon from '@mui/icons-material/Home';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import SellIcon from '@mui/icons-material/Sell';

// Import ABI
import LandRegistryABI from './contracts/LandRegistry.json';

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

// Helper function to handle document downloads
const handleDocumentDownload = (documentHash, documentType, landId) => {
  // Create a simple text-based document as fallback
  const generateFallbackDocument = () => {
    const content = `
      Land Registration Document
      -------------------------
      Document Type: ${documentType}
      Land ID: ${landId}
      Generated: ${new Date().toLocaleString()}
      
      This document serves as a placeholder for the original document that could not be retrieved from IPFS.
      Please contact the system administrator for the original document.
    `;
    
    // Create a Blob from the content
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    
    // Create a link and trigger download
    const a = document.createElement('a');
    a.href = url;
    a.download = `${documentType.replace(/\s+/g, '_')}_Land_${landId}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };
  
  // Try to fetch from IPFS first, fall back to generated document
  if (isValidDocument(documentHash)) {
    // Try to open in new tab first
    window.open(formatIPFSLink(documentHash), '_blank');
    
    // Set a timeout to check if the document loaded successfully
    setTimeout(() => {
      // Offer fallback download if IPFS fails - using window.confirm instead of confirm
      if (window.confirm(`The document may not have loaded correctly from IPFS. Would you like to download a placeholder document instead?`)) {
        generateFallbackDocument();
      }
    }, 3000);
  } else {
    // If no valid hash, just generate a fallback document
    generateFallbackDocument();
  }
};

// Function to generate a transaction receipt PDF
const generateTransactionReceipt = (landId, from, to, price, date) => {
  // Create receipt content
  const content = `
    LAND TRANSFER RECEIPT
    ====================
    
    TRANSACTION DETAILS
    ------------------
    Land ID: ${landId}
    From: ${from}
    To: ${to}
    Price: ${price} ETH
    Date: ${date}
    
    This document serves as an official receipt for the land transfer transaction.
    This transaction has been recorded on the blockchain and is immutable.
    
    Generated: ${new Date().toLocaleString()}
  `;
  
  // Create a Blob from the content
  const blob = new Blob([content], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  
  // Create a link and trigger download
  const a = document.createElement('a');
  a.href = url;
  a.download = `Land_Transfer_Receipt_${landId}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

// Contract constants
const CONTRACT_ADDRESS = '0x5FbDB2315678afecb367f032d93F642f64180aa3';

function App() {
  const [account, setAccount] = useState('');
  const [contract, setContract] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isRegistered, setIsRegistered] = useState(false);
  const [userRole, setUserRole] = useState(null);
  const [activeTab, setActiveTab] = useState(0);
  const [name, setName] = useState('');
  const [aadharNumber, setAadharNumber] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [myProperties, setMyProperties] = useState([]);
  const [availableProperties, setAvailableProperties] = useState([]);
  const [soldLands, setSoldLands] = useState([]);
  const [transactionHistory, setTransactionHistory] = useState([]);
  
  // Land registration states
  const [landState, setLandState] = useState('');
  const [landDistrict, setLandDistrict] = useState('');
  const [landTaluk, setLandTaluk] = useState('');
  const [landArea, setLandArea] = useState('');
  const [landPrice, setLandPrice] = useState('');
  const [ownershipDoc, setOwnershipDoc] = useState(null);
  const [aadharDoc, setAadharDoc] = useState(null);
  const [panDoc, setPanDoc] = useState(null);
  const [revenueDoc, setRevenueDoc] = useState(null);

  // Buyer documents and purchase dialog states
  const [buyerDocuments, setBuyerDocuments] = useState({
    aadhar: null,
    pan: null,
    revenue: null
  });
  const [showBuyDialog, setShowBuyDialog] = useState(false);
  const [selectedLandToBuy, setSelectedLandToBuy] = useState(null);

  // Function to handle file uploads
  const handleFileUpload = async (file, type) => {
    try {
      // TODO: Implement IPFS upload
      return "ipfs_hash_placeholder"; // Replace with actual IPFS upload
    } catch (err) {
      console.error('File upload error:', err);
      throw err;
    }
  };

  // Function to load my properties
  const loadMyProperties = async () => {
    if (!contract || !account) return;
    try {
      setLoading(true);
      
      // Get total lands
      const totalLands = await contract.totalLands();
      const myLands = [];
      
      // Check each land
      for (let i = 1; i <= totalLands; i++) {
        try {
          const land = await contract.lands(i);
          if (land.owner.toLowerCase() === account.toLowerCase()) {
            // Get transfer history to find previous owner
            const transferEvents = await contract.queryFilter(
              contract.filters.LandTransferred(i)
            );
            
            let previousOwner = "Original Registration";
            if (transferEvents.length > 0) {
              const latestTransfer = transferEvents[transferEvents.length - 1];
              previousOwner = latestTransfer.args.from;
            }
            
            const landData = {
              id: i.toString(),
              location: {
                state: land.location.state,
                district: land.location.district,
                taluk: land.location.taluk
              },
              area: formatEther(land.area),
              price: formatEther(land.price),
              owner: land.owner,
              ownerName: land.ownerName,
              isVerified: land.isVerified,
              isForSale: land.isForSale,
              registrationDate: new Date(Number(land.registrationDate) * 1000).toLocaleString(),
              ownershipDoc: land.ownershipDoc,
              aadharCard: land.aadharCard,
              panCard: land.panCard,
              revenueDoc: land.revenueDoc,
              previousOwner: previousOwner
            };
            myLands.push(landData);
          }
        } catch (err) {
          console.error(`Error loading land ${i}:`, err);
        }
      }
      
      setMyProperties(myLands);
    } catch (err) {
      console.error('Error loading my properties:', err);
      setError('Failed to load your properties');
    } finally {
      setLoading(false);
    }
  };

  const loadSoldLands = async () => {
    if (!contract || !account) return;
    try {
      setLoading(true);
      
      // Get all transfer events
      const filter = contract.filters.LandTransferred();
      const events = await contract.queryFilter(filter);
      
      // Filter events where the current user is the seller (from address)
      const userSoldEvents = events.filter(event => 
        event.args.from && event.args.from.toLowerCase() === account.toLowerCase()
      );
      
      if (userSoldEvents.length === 0) {
        setSoldLands([]);
        setLoading(false);
        return;
      }
      
      console.log('Found sold events:', userSoldEvents.length);
      
      const provider = await contract.runner.provider;
      const soldLandsData = await Promise.all(
        userSoldEvents.map(async (event) => {
          try {
            const landId = event.args.landId;
            console.log('Processing sold land:', landId.toString());
            
            const land = await contract.lands(landId);
            const block = await provider.getBlock(event.blockNumber);
            
            return {
              id: landId.toString(),
              buyer: event.args.to,
              price: formatEther(event.args.price),
              date: new Date(Number(block.timestamp) * 1000).toLocaleString(),
              location: {
                state: land.location.state,
                district: land.location.district,
                taluk: land.location.taluk
              }
            };
          } catch (err) {
            console.error('Error processing sold land:', err);
            return null;
          }
        })
      );
      
      // Filter out any null values from errors
      const validSoldLands = soldLandsData.filter(land => land !== null);
      console.log('Valid sold lands:', validSoldLands.length);
      
      setSoldLands(validSoldLands);
    } catch (err) {
      console.error('Error loading sold lands:', err);
      setError('Failed to load sold lands');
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
        LandRegistryABI.abi,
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

  const handleRegisterLand = async () => {
    if (!contract) {
      setError('Contract not initialized');
      return;
    }

    try {
      setLoading(true);
      setError('');

      // Validate inputs
      if (!landState || !landDistrict || !landTaluk || !landArea || !landPrice) {
        throw new Error('Please fill in all location and property details');
      }

      if (!ownershipDoc || !aadharDoc || !panDoc || !revenueDoc) {
        throw new Error('Please upload all required documents');
      }

      // Upload documents to IPFS
      const ownershipHash = await handleFileUpload(ownershipDoc, 'ownership');
      const aadharHash = await handleFileUpload(aadharDoc, 'aadhar');
      const panHash = await handleFileUpload(panDoc, 'pan');
      const revenueHash = await handleFileUpload(revenueDoc, 'revenue');

      // Normalize district name
      const normalizedDistrict = landDistrict.toLowerCase().trim();

      console.log('Registering land with details:', {
        state: landState,
        district: normalizedDistrict,
        taluk: landTaluk,
        area: landArea,
        price: parseEther(landPrice.toString()),
        ownershipDoc: ownershipHash,
        aadharCard: aadharHash,
        panCard: panHash,
        revenueDoc: revenueHash
      });

      // Register land
      const tx = await contract.registerLand(
        landState,
        normalizedDistrict,
        landTaluk,
        parseEther(landArea.toString()),
        parseEther(landPrice.toString()),
        ownershipHash,
        aadharHash,
        panHash,
        revenueHash
      );

      await tx.wait();
      setSuccess('Land registered successfully! Waiting for inspector verification.');

      // Reset form
      setLandState('');
      setLandDistrict('');
      setLandTaluk('');
      setLandArea('');
      setLandPrice('');
      setOwnershipDoc(null);
      setAadharDoc(null);
      setPanDoc(null);
      setRevenueDoc(null);

      // Refresh properties list
      await loadMyProperties();
    } catch (err) {
      console.error('Registration error:', err);
      setError(err.message || 'Failed to register land');
    } finally {
      setLoading(false);
    }
  };

  const loadAvailableProperties = async () => {
    if (!contract || !account) return;
    try {
      setLoading(true);
      const totalLands = await contract.totalLands();
      
      const availableProperties = [];
      
      for (let i = 1; i <= totalLands; i++) {
        const land = await contract.lands(i);
        
        // Only include verified lands that are for sale and not owned by the current user
        const isVerified = land.isVerified;
        const isForSale = land.isForSale;
        const owner = land.owner;
        const currentUser = account.toLowerCase();
        
        if (isVerified && isForSale && owner.toLowerCase() !== currentUser) {
          availableProperties.push({
            id: i,
            location: {
              state: land.location.state,
              district: land.location.district,
              taluk: land.location.taluk
            },
            area: formatEther(land.area),
            price: formatEther(land.price),
            owner: land.owner,
            ownershipDoc: land.ownershipDoc,
            aadharCard: land.aadharCard,
            panCard: land.panCard,
            revenueDoc: land.revenueDoc
          });
        }
      }
      
      console.log('Total available properties:', availableProperties.length);
      setAvailableProperties(availableProperties);
    } catch (err) {
      console.error('Error loading available properties:', err);
      setError('Failed to load available properties');
    } finally {
      setLoading(false);
    }
  };

  // Add auto-refresh for available properties
  useEffect(() => {
    if (contract && account) {
      loadAvailableProperties();
      // Refresh every 5 seconds
      const interval = setInterval(loadAvailableProperties, 5000);
      return () => clearInterval(interval);
    }
  }, [contract, account]);

  const handlePurchase = async (landId) => {
    if (!contract) {
      setError('Contract not initialized');
      return;
    }

    try {
      setLoading(true);
      setError('');

      // Get land details to verify price
      const land = await contract.lands(landId);
      console.log('Land details:', land);

      // Create a simple transfer document hash
      const transferDoc = id("TRANSFER_" + landId + "_" + Date.now());
      console.log('Transfer document:', transferDoc);

      // Get the price in wei
      const price = land.price;
      console.log('Price to pay:', formatEther(price), 'ETH');

      // Send the transaction with the exact price
      console.log('Sending transaction with value:', price.toString());
      const tx = await contract.buyLand(landId, transferDoc, {
        value: price,
        gasLimit: 500000 // Set a reasonable gas limit
      });

      console.log('Transaction sent:', tx.hash);
      const receipt = await tx.wait();
      console.log('Transaction confirmed:', receipt);

      setSuccess('Land purchased successfully! Transaction: ' + tx.hash);
      await loadMyProperties(); // Refresh my properties first
      await loadAvailableProperties(); // Then refresh available properties
    } catch (err) {
      console.error('Purchase error:', err);
      if (err.message.includes('insufficient funds')) {
        setError('Insufficient funds to purchase land. Make sure you have enough ETH.');
      } else if (err.message.includes('User not registered')) {
        setError('Please register as a user first before purchasing land.');
      } else {
        setError(err.message || 'Failed to purchase land');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleMarkForSale = async (landId) => {
    if (!contract) {
      setError('Contract not initialized');
      return;
    }

    try {
      setLoading(true);
      setError('');

      // Get land details
      const land = await contract.lands(landId);
      console.log('Land details:', land);

      // Mark land for sale
      console.log('Marking land for sale:', landId);
      const tx = await contract.putLandForSale(landId, land.price);
      await tx.wait();
      console.log('Land marked for sale successfully');

      setSuccess('Land marked for sale successfully');
      await loadMyProperties(); // Refresh the list
    } catch (err) {
      console.error('Error marking land for sale:', err);
      setError(err.message || 'Failed to mark land for sale');
    } finally {
      setLoading(false);
    }
  };

  // Function to load user role
  const loadUserRole = async () => {
    if (!contract || !account) return;
    try {
      const userDetails = await contract.users(account);
      setUserRole(userDetails.isRegistered ? 'user' : null);
    } catch (err) {
      console.error('Error loading user role:', err);
      setError('Failed to load user role');
    }
  };

  useEffect(() => {
    const init = async () => {
      if (window.ethereum && account) {
        await initializeContract();
      }
    };
    init();
  }, [account]);

  useEffect(() => {
    if (contract && account) {
      loadUserRole();
    }
  }, [contract, account]);

  useEffect(() => {
    if (isRegistered && contract) {
      loadMyProperties();
      loadAvailableProperties();
    }
  }, [isRegistered, contract]);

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

      // Create ethers provider and contract instance
      const provider = new BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      
      // Create contract instance
      const landRegistryContract = new Contract(
        CONTRACT_ADDRESS,
        LandRegistryABI.abi,
        signer
      );
      setContract(landRegistryContract);

      // Check if user is registered
      const userDetails = await landRegistryContract.users(account);
      setIsRegistered(userDetails.isRegistered);
      
      setSuccess('Wallet connected successfully');
    } catch (err) {
      console.error('Connection error:', err);
      setError('Failed to connect wallet');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterUser = async () => {
    if (!contract) {
      setError('Please connect your wallet first');
      return;
    }

    if (!name || !aadharNumber || !panNumber) {
      setError('Please fill in all fields');
      return;
    }

    try {
      setLoading(true);
      setError('');
      setSuccess('');

      console.log('Registering user:', { name, aadharNumber, panNumber });
      const tx = await contract.registerUser(name, aadharNumber, panNumber);
      await tx.wait();

      setSuccess('Registration successful!');
      setIsRegistered(true);
      
      // Clear form
      setName('');
      setAadharNumber('');
      setPanNumber('');
    } catch (err) {
      console.error('Registration error:', err);
      setError(err.message || 'Failed to register user');
    } finally {
      setLoading(false);
    }
  };

  const handleTabChange = (event, newValue) => {
    setActiveTab(newValue);
    if (newValue === 3) {
      loadSoldLands();
    }
  };

  const renderBuyerInterface = () => (
    <Box sx={{ mt: 4 }}>
      <Typography variant="h5" gutterBottom>
        Available Properties
      </Typography>
      {/* Add your buyer interface components here */}
    </Box>
  );

  const renderSellerInterface = () => (
    <Box sx={{ mt: 4 }}>
      <Typography variant="h5" gutterBottom>
        My Properties
      </Typography>
      {/* Add your seller interface components here */}
    </Box>
  );

  const renderSellLandForm = () => (
    <Paper sx={{ p: 3, mb: 3 }}>
      <Typography variant="h6" gutterBottom>Register Land for Sale</Typography>
      <Grid container spacing={2}>
        <Grid item xs={12} sm={6}>
          <TextField
            label="State"
            value={landState}
            onChange={(e) => setLandState(e.target.value)}
            fullWidth
            required
          />
        </Grid>
        <Grid item xs={12} sm={6}>
          <TextField
            label="District"
            value={landDistrict}
            onChange={(e) => setLandDistrict(e.target.value)}
            fullWidth
            required
          />
        </Grid>
        <Grid item xs={12} sm={6}>
          <TextField
            label="Taluk"
            value={landTaluk}
            onChange={(e) => setLandTaluk(e.target.value)}
            fullWidth
            required
          />
        </Grid>
        <Grid item xs={12} sm={6}>
          <TextField
            label="Area (sq. ft)"
            type="number"
            value={landArea}
            onChange={(e) => setLandArea(e.target.value)}
            fullWidth
            required
          />
        </Grid>
        <Grid item xs={12} sm={6}>
          <TextField
            label="Price (ETH)"
            type="number"
            value={landPrice}
            onChange={(e) => setLandPrice(e.target.value)}
            fullWidth
            required
          />
        </Grid>
        <Grid item xs={12}>
          <Typography variant="subtitle1" gutterBottom>Required Documents</Typography>
        </Grid>
        <Grid item xs={12} sm={6}>
          <Button
            variant="outlined"
            component="label"
            fullWidth
            startIcon={<UploadFileIcon />}
          >
            Upload Ownership Document
            <input
              type="file"
              hidden
              onChange={(e) => setOwnershipDoc(e.target.files[0])}
            />
          </Button>
          {ownershipDoc && <Typography variant="caption">{ownershipDoc.name}</Typography>}
        </Grid>
        <Grid item xs={12} sm={6}>
          <Button
            variant="outlined"
            component="label"
            fullWidth
            startIcon={<UploadFileIcon />}
          >
            Upload Aadhar Card
            <input
              type="file"
              hidden
              onChange={(e) => setAadharDoc(e.target.files[0])}
            />
          </Button>
          {aadharDoc && <Typography variant="caption">{aadharDoc.name}</Typography>}
        </Grid>
        <Grid item xs={12} sm={6}>
          <Button
            variant="outlined"
            component="label"
            fullWidth
            startIcon={<UploadFileIcon />}
          >
            Upload PAN Card
            <input
              type="file"
              hidden
              onChange={(e) => setPanDoc(e.target.files[0])}
            />
          </Button>
          {panDoc && <Typography variant="caption">{panDoc.name}</Typography>}
        </Grid>
        <Grid item xs={12} sm={6}>
          <Button
            variant="outlined"
            component="label"
            fullWidth
            startIcon={<UploadFileIcon />}
          >
            Upload Revenue Document
            <input
              type="file"
              hidden
              onChange={(e) => setRevenueDoc(e.target.files[0])}
            />
          </Button>
          {revenueDoc && <Typography variant="caption">{revenueDoc.name}</Typography>}
        </Grid>
        <Grid item xs={12}>
          <Button
            variant="contained"
            color="primary"
            onClick={handleRegisterLand}
            disabled={loading}
            fullWidth
          >
            {loading ? 'Registering...' : 'Register Land'}
          </Button>
        </Grid>
      </Grid>
    </Paper>
  );

  const renderMyProperties = () => (
    <Grid container spacing={3}>
      {myProperties.map((land) => (
        <Grid item xs={12} md={6} key={land.id}>
          <Card>
            <CardContent>
              <Typography variant="h6">Land ID: {land.id}</Typography>
              <Typography>State: {land.location.state}</Typography>
              <Typography>District: {land.location.district}</Typography>
              <Typography>Taluk: {land.location.taluk}</Typography>
              <Typography>Area: {land.area} sq. ft</Typography>
              <Typography>Price: {land.price} ETH</Typography>
              <Typography>Status: {land.isVerified ? 'Verified' : 'Pending Verification'}</Typography>
              <Typography>For Sale: {land.isForSale ? 'Yes' : 'No'}</Typography>
              
              <Box sx={{ mt: 2 }}>
                <Typography variant="subtitle2" gutterBottom>Documents:</Typography>
                
                <Button 
                  variant="contained" 
                  size="small" 
                  onClick={() => handleDocumentDownload(land.ownershipDoc, "Ownership Document", land.id)}
                  startIcon={<UploadFileIcon />}
                  sx={{ mb: 1, mr: 1, textTransform: 'none' }}
                >
                  Ownership Document
                </Button>
                
                <Button 
                  variant="contained" 
                  size="small" 
                  onClick={() => handleDocumentDownload(land.aadharCard, "Aadhar Card", land.id)}
                  startIcon={<UploadFileIcon />}
                  sx={{ mb: 1, mr: 1, textTransform: 'none' }}
                >
                  Aadhar Card
                </Button>
                
                <Button 
                  variant="contained" 
                  size="small" 
                  onClick={() => handleDocumentDownload(land.panCard, "PAN Card", land.id)}
                  startIcon={<UploadFileIcon />}
                  sx={{ mb: 1, mr: 1, textTransform: 'none' }}
                >
                  PAN Card
                </Button>
                
                <Button 
                  variant="contained" 
                  size="small" 
                  onClick={() => handleDocumentDownload(land.revenueDoc, "Revenue Document", land.id)}
                  startIcon={<UploadFileIcon />}
                  sx={{ mb: 1, mr: 1, textTransform: 'none' }}
                >
                  Revenue Document
                </Button>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 2 }}>
                {land.isForSale ? (
                  <Chip 
                    label="For Sale" 
                    color="info" 
                    icon={<SellIcon />}
                    sx={{ mt: 2 }}
                  />
                ) : (
                  <Button
                    variant="outlined"
                    color="primary"
                    size="small"
                    onClick={() => handleMarkForSale(land.id)}
                    disabled={loading}
                    sx={{ mt: 2 }}
                  >
                    Put For Sale
                  </Button>
                )}
                <Button
                  variant="contained"
                  color="secondary"
                  size="small"
                  onClick={() => generateTransactionReceipt(land.id, land.previousOwner || "Original Registration", account, land.price, land.registrationDate)}
                  sx={{ mt: 1 }}
                >
                  Download Receipt
                </Button>
              </Box>

              {!land.isVerified && (
                <Typography color="info.main" sx={{ mt: 2, textAlign: 'center' }}>
                  Waiting for inspector verification
                </Typography>
              )}
            </CardContent>
          </Card>
        </Grid>
      ))}
    </Grid>
  );

  const renderAvailableProperties = () => (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h5" gutterBottom>Available Properties</Typography>
      {availableProperties.length === 0 ? (
        <Typography>No properties available for purchase.</Typography>
      ) : (
        <Grid container spacing={3}>
          {availableProperties.map((property) => (
            <Grid item xs={12} md={6} key={property.id}>
              <Card>
                <CardContent>
                  <Typography variant="h6">Land ID: {property.id}</Typography>
                  <Typography>State: {property.location.state}</Typography>
                  <Typography>District: {property.location.district}</Typography>
                  <Typography>Taluk: {property.location.taluk}</Typography>
                  <Typography>Area: {property.area} sq. ft</Typography>
                  <Typography>Price: {property.price} ETH</Typography>
                  <Typography>Owner: {property.owner}</Typography>
                  
                  <Box sx={{ mt: 2 }}>
                    <Typography variant="subtitle2" gutterBottom>Documents:</Typography>
                    
                    <Button 
                      variant="contained" 
                      size="small" 
                      onClick={() => handleDocumentDownload(property.ownershipDoc, "Ownership Document", property.id)}
                      startIcon={<UploadFileIcon />}
                      sx={{ mb: 1, mr: 1, textTransform: 'none' }}
                    >
                      Ownership Document
                    </Button>
                    
                    <Button 
                      variant="contained" 
                      size="small" 
                      onClick={() => handleDocumentDownload(property.aadharCard, "Aadhar Card", property.id)}
                      startIcon={<UploadFileIcon />}
                      sx={{ mb: 1, mr: 1, textTransform: 'none' }}
                    >
                      Aadhar Card
                    </Button>
                    
                    <Button 
                      variant="contained" 
                      size="small" 
                      onClick={() => handleDocumentDownload(property.panCard, "PAN Card", property.id)}
                      startIcon={<UploadFileIcon />}
                      sx={{ mb: 1, mr: 1, textTransform: 'none' }}
                    >
                      PAN Card
                    </Button>
                    
                    <Button 
                      variant="contained" 
                      size="small" 
                      onClick={() => handleDocumentDownload(property.revenueDoc, "Revenue Document", property.id)}
                      startIcon={<UploadFileIcon />}
                      sx={{ mb: 1, mr: 1, textTransform: 'none' }}
                    >
                      Revenue Document
                    </Button>
                  </Box>

                  <Box sx={{ mt: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Button
                      variant="contained"
                      color="primary"
                      onClick={() => handleBuyLand(property)}
                      disabled={loading}
                      fullWidth
                    >
                      {loading ? (
                        <CircularProgress size={24} />
                      ) : (
                        `Buy for ${property.price} ETH`
                      )}
                    </Button>
                    
                    {/* Add a button to view transaction history */}
                    <Button
                      variant="outlined"
                      color="secondary"
                      size="small"
                      onClick={() => {
                        // Show transaction history in a dialog or generate a receipt
                        alert("Transaction history will be available after purchase");
                      }}
                    >
                      View History
                    </Button>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}
    </Paper>
  );

  const renderSoldLands = () => (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h6" gutterBottom>
        Sold Lands History
      </Typography>
      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
          <CircularProgress />
        </Box>
      ) : (
        <Grid container spacing={3}>
          {soldLands.map((land) => (
            <Grid item xs={12} sm={6} md={4} key={land.id}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Land ID: {land.id}
                  </Typography>
                  <Typography color="textSecondary" gutterBottom>
                    Location: {land.location.state}, {land.location.district}, {land.location.taluk}
                  </Typography>
                  <Box sx={{ mt: 2 }}>
                    <Typography variant="body2">
                      <strong>Sold To:</strong> {land.buyer}
                    </Typography>
                    <Typography variant="body2">
                      <strong>Price:</strong> {land.price} ETH
                    </Typography>
                    <Typography variant="body2">
                      <strong>Sale Date:</strong> {land.date}
                    </Typography>
                  </Box>
                  <Chip
                    label="Sold"
                    color="secondary"
                    size="small"
                    icon={<SellIcon />}
                    sx={{ mt: 2 }}
                  />
                  <Button
                    variant="contained"
                    color="primary"
                    size="small"
                    sx={{ mt: 2 }}
                    onClick={() => generateTransactionReceipt(land.id, account, land.buyer, land.price, land.date)}
                  >
                    Generate Receipt
                  </Button>
                </CardContent>
              </Card>
            </Grid>
          ))}
          {soldLands.length === 0 && (
            <Grid item xs={12}>
              <Typography variant="body1" align="center">
                No lands have been sold yet
              </Typography>
            </Grid>
          )}
        </Grid>
      )}
    </Paper>
  );

  const renderRegisteredContent = () => (
    <Box sx={{ width: '100%' }}>
      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs value={activeTab} onChange={handleTabChange}>
          <Tab label="Sell Land" />
          <Tab label="My Properties" />
          <Tab label="Buy Land" />
          <Tab label="Sold Lands" />
        </Tabs>
      </Box>
      {activeTab === 0 && renderSellLandForm()}
      {activeTab === 1 && renderMyProperties()}
      {activeTab === 2 && renderAvailableProperties()}
      {activeTab === 3 && renderSoldLands()}
    </Box>
  );

  const renderContent = () => {
    if (!account) {
      return (
        <Box sx={{ textAlign: 'center', mt: 4 }}>
          <Button
            variant="contained"
            onClick={connectWallet}
            disabled={loading}
            startIcon={<AccountBalanceWalletIcon />}
          >
            Connect Wallet
          </Button>
        </Box>
      );
    }

    if (!isRegistered) {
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
          <Typography variant="h5" gutterBottom>
            Register as User
          </Typography>
          <Box sx={{ width: '100%', mb: 2 }}>
            <TextField
              label="Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              fullWidth
              required
              sx={{ mb: 2 }}
            />
            <TextField
              label="Aadhar Number"
              value={aadharNumber}
              onChange={(e) => setAadharNumber(e.target.value)}
              fullWidth
              required
              sx={{ mb: 2 }}
            />
            <TextField
              label="PAN Number"
              value={panNumber}
              onChange={(e) => setPanNumber(e.target.value)}
              fullWidth
              required
              sx={{ mb: 2 }}
            />
          </Box>
          <Button
            variant="contained"
            color="primary"
            onClick={handleRegisterUser}
            disabled={loading}
            fullWidth
          >
            {loading ? 'Registering...' : 'Register'}
          </Button>
        </Paper>
      );
    }

    return (
      <Box sx={{ width: '100%', mt: 4 }}>
        {renderRegisteredContent()}
      </Box>
    );
  };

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

  // Function to handle buyer document uploads
  const handleBuyerDocumentUpload = (file, type) => {
    const newBuyerDocuments = { ...buyerDocuments };
    newBuyerDocuments[type] = file;
    setBuyerDocuments(newBuyerDocuments);
  };

  // Function to handle land purchase
  const handleBuyLand = (land) => {
    setSelectedLandToBuy(land);
    setShowBuyDialog(true);
  };

  // Function to complete land purchase
  const completePurchase = async () => {
    if (!selectedLandToBuy || !contract || !account) return;
    
    try {
      setLoading(true);
      setError('');
      
      // Check if all required documents are uploaded
      if (!buyerDocuments.aadhar || !buyerDocuments.pan || !buyerDocuments.revenue) {
        setError('Please upload all required documents');
        return;
      }
      
      // Upload documents to IPFS (or simulate it)
      const aadharHash = await handleFileUpload(buyerDocuments.aadhar, 'aadhar');
      const panHash = await handleFileUpload(buyerDocuments.pan, 'pan');
      const revenueHash = await handleFileUpload(buyerDocuments.revenue, 'revenue');
      
      // Create transfer document hash
      const transferDoc = `transfer_${Date.now()}`;
      
      // Call the buyLand function on the smart contract
      const tx = await contract.buyLand(
        selectedLandToBuy.id,
        transferDoc,
        { value: parseEther(selectedLandToBuy.price.toString()) }
      );
      await tx.wait();
      
      // Store transaction details for receipt generation
      const transactionDetails = {
        landId: selectedLandToBuy.id,
        from: selectedLandToBuy.owner,
        to: account,
        price: selectedLandToBuy.price,
        date: new Date().toLocaleString()
      };
      
      // Add to transaction history
      const updatedTransactionHistory = [...transactionHistory, transactionDetails];
      setTransactionHistory(updatedTransactionHistory);
      
      setSuccess('Land purchased successfully! You can download the transaction receipt from your properties list.');
      setShowBuyDialog(false);
      
      // Reset buyer documents
      setBuyerDocuments({
        aadhar: null,
        pan: null,
        revenue: null
      });
      
      // Reload lands
      await loadAvailableProperties();
      await loadMyProperties();
      
    } catch (err) {
      console.error('Error buying land:', err);
      setError(err.message || 'Failed to buy land');
    } finally {
      setLoading(false);
    }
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
      {showBuyDialog && (
        <Paper sx={{ p: 3, position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', zIndex: 1 }}>
          <Typography variant="h6" gutterBottom>
            Purchase Confirmation
          </Typography>
          <Typography>
            You are about to purchase land {selectedLandToBuy.id} for {selectedLandToBuy.price} ETH.
          </Typography>
          <Box sx={{ mt: 2 }}>
            <Typography variant="subtitle2" gutterBottom>Required Documents:</Typography>
            
            <Button 
              variant="outlined" 
              component="label" 
              fullWidth 
              startIcon={<UploadFileIcon />}
            >
              Upload Aadhar Card
              <input 
                type="file" 
                hidden 
                onChange={(e) => handleBuyerDocumentUpload(e.target.files[0], 'aadhar')} 
              />
            </Button>
            {buyerDocuments.aadhar && <Typography variant="caption">{buyerDocuments.aadhar.name}</Typography>}
            <Button 
              variant="outlined" 
              component="label" 
              fullWidth 
              startIcon={<UploadFileIcon />}
              sx={{ mt: 1 }}
            >
              Upload PAN Card
              <input 
                type="file" 
                hidden 
                onChange={(e) => handleBuyerDocumentUpload(e.target.files[0], 'pan')} 
              />
            </Button>
            {buyerDocuments.pan && <Typography variant="caption">{buyerDocuments.pan.name}</Typography>}
            <Button 
              variant="outlined" 
              component="label" 
              fullWidth 
              startIcon={<UploadFileIcon />}
              sx={{ mt: 1 }}
            >
              Upload Revenue Document
              <input 
                type="file" 
                hidden 
                onChange={(e) => handleBuyerDocumentUpload(e.target.files[0], 'revenue')} 
              />
            </Button>
            {buyerDocuments.revenue && <Typography variant="caption">{buyerDocuments.revenue.name}</Typography>}
          </Box>
          <Button
            variant="contained"
            color="primary"
            onClick={completePurchase}
            disabled={loading}
            fullWidth
            sx={{ mt: 2 }}
          >
            {loading ? 'Processing...' : 'Confirm Purchase'}
          </Button>
        </Paper>
      )}
    </Container>
  );
}

export default App;
