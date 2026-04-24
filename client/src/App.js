import React, { useState, useEffect } from 'react';
import { 
  BrowserProvider, 
  Contract, 
  formatEther, 
  parseEther,
  isAddress,
  ZeroAddress 
} from 'ethers';
import {
  Container,
  Typography,
  Box,
  Button,
  Alert,
  CircularProgress
} from '@mui/material';
import RoleSelector from './components/RoleSelector';
import GovernmentPortal from './components/GovernmentPortal';
import InspectorPortal from './components/InspectorPortal';
import LandRegistration from './components/LandRegistration';
import LandList from './components/LandList';
import LandTransfer from './components/LandTransfer';

// Import ABI and contract address
import LandRegistryABI from './artifacts/contracts/LandRegistry.sol/LandRegistry.json';
const CONTRACT_ADDRESS = '0x5FbDB2315678afecb367f032d93F642f64180aa3';
const GOVERNMENT_OFFICIAL = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';

function App() {
  const [account, setAccount] = useState('');
  const [contract, setContract] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [selectedRole, setSelectedRole] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isRegistered, setIsRegistered] = useState(false);

  useEffect(() => {
    if (window.ethereum) {
      window.ethereum.on('accountsChanged', handleAccountChange);
      window.ethereum.on('chainChanged', () => window.location.reload());
    }
    return () => {
      if (window.ethereum) {
        window.ethereum.removeListener('accountsChanged', handleAccountChange);
      }
    };
  }, []);

  const init = async () => {
    if (!window.ethereum) {
      setError('Please install MetaMask to use this application');
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      // Request account access
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
      setAccount(accounts[0]);

      // Create provider and contract instance
      const provider = new BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const landRegistry = new Contract(CONTRACT_ADDRESS, LandRegistryABI.abi, signer);
      setContract(landRegistry);

      // Check user roles and registration status
      await loadUserRole(landRegistry, accounts[0]);
    } catch (err) {
      console.error('Error initializing app:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadUserRole = async (contract, address) => {
    try {
      // Check if the address is the government official
      const isGovernmentOfficial = address.toLowerCase() === GOVERNMENT_OFFICIAL.toLowerCase();
      
      // Check if the address is a land inspector
      const isLandInspector = await contract.isLandInspector(address);
      
      // Check if the user is registered
      const isUserRegistered = await contract.registeredUsers(address);
      setIsRegistered(isUserRegistered);

      setUserRole({
        isGovernmentOfficial,
        isLandInspector,
        isRegistered: isUserRegistered
      });
    } catch (err) {
      console.error('Error loading user role:', err);
      setError('Error loading user role: ' + err.message);
    }
  };

  const handleAccountChange = async (accounts) => {
    if (accounts.length === 0) {
      setAccount('');
      setUserRole(null);
      setSelectedRole('');
      setContract(null);
      setIsRegistered(false);
    } else {
      setAccount(accounts[0]);
      if (contract) {
        await loadUserRole(contract, accounts[0]);
      }
    }
  };

  const handleRoleSelect = (role) => {
    setSelectedRole(role);
  };

  const renderContent = () => {
    if (!selectedRole) {
      return (
        <RoleSelector 
          onRoleSelect={handleRoleSelect} 
          userRole={userRole} 
          isRegistered={isRegistered}
          contract={contract}
        />
      );
    }

    switch (selectedRole) {
      case 'GovernmentOfficial':
        return <GovernmentPortal contract={contract} account={account} />;
      case 'LandInspector':
        return <InspectorPortal contract={contract} account={account} />;
      case 'Seller':
        return (
          <Box>
            <Typography variant="h4" gutterBottom>Seller Portal</Typography>
            <LandRegistration contract={contract} account={account} />
            <Box sx={{ mt: 4 }}>
              <LandList contract={contract} account={account} />
            </Box>
          </Box>
        );
      case 'Buyer':
        return (
          <Box>
            <Typography variant="h4" gutterBottom>Buyer Portal</Typography>
            <LandTransfer contract={contract} account={account} />
            <Box sx={{ mt: 4 }}>
              <LandList contract={contract} account={account} />
            </Box>
          </Box>
        );
      default:
        return (
          <RoleSelector 
            onRoleSelect={handleRoleSelect} 
            userRole={userRole} 
            isRegistered={isRegistered}
            contract={contract}
          />
        );
    }
  };

  return (
    <Container>
      <Box sx={{ mt: 4 }}>
        <Typography variant="h3" gutterBottom align="center">
          Land Registration DApp
        </Typography>

        {!account ? (
          <Box sx={{ textAlign: 'center', mt: 4 }}>
            <Button 
              variant="contained" 
              size="large" 
              onClick={init}
              disabled={loading}
            >
              {loading ? 'Connecting...' : 'Connect Wallet'}
            </Button>
          </Box>
        ) : (
          <>
            <Box sx={{ mb: 4, textAlign: 'center' }}>
              <Typography variant="subtitle1">
                Connected Account: {`${account.slice(0, 6)}...${account.slice(-4)}`}
              </Typography>
              {selectedRole && (
                <Button
                  variant="outlined"
                  sx={{ mt: 1 }}
                  onClick={() => setSelectedRole('')}
                >
                  Change Role
                </Button>
              )}
            </Box>

            {error && (
              <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
                {error}
              </Alert>
            )}

            {loading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
                <CircularProgress />
              </Box>
            ) : (
              renderContent()
            )}
          </>
        )}
      </Box>
    </Container>
  );
}

export default App;
