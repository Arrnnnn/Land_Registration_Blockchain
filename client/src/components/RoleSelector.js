import React, { useState } from 'react';
import {
  Box,
  Button,
  Typography,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Grid,
  Paper
} from '@mui/material';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import SellIcon from '@mui/icons-material/Sell';
import ShoppingCartIcon from '@mui/icons-material/ShoppingCart';

function RoleSelector({ onRoleSelect, userRole, contract }) {
  const [showRegistrationDialog, setShowRegistrationDialog] = useState(false);
  const [registrationData, setRegistrationData] = useState({
    name: '',
    aadharNumber: '',
    panNumber: ''
  });
  const [error, setError] = useState('');

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setRegistrationData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleRegister = async () => {
    const { name, aadharNumber, panNumber } = registrationData;
    if (!name || !aadharNumber || !panNumber) {
      setError('All fields are required');
      return;
    }

    if (aadharNumber.length !== 12) {
      setError('Aadhar number must be 12 digits');
      return;
    }

    if (panNumber.length !== 10) {
      setError('PAN number must be 10 characters');
      return;
    }

    try {
      await contract.registerUser(name, aadharNumber, panNumber);
      setShowRegistrationDialog(false);
      window.location.reload();
    } catch (error) {
      console.error('Registration error:', error);
      setError(error.message);
    }
  };

  if (!userRole) {
    return (
      <Box sx={{ textAlign: 'center', mt: 4 }}>
        <Typography>Loading user role...</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ mt: 4 }}>
      <Typography variant="h4" gutterBottom align="center">
        Land Registration System
      </Typography>

      <Grid container spacing={3} justifyContent="center" sx={{ mt: 2 }}>
        {userRole.isGovernmentOfficial && (
          <Grid item xs={12} md={6}>
            <Paper 
              elevation={3}
              sx={{ 
                p: 3, 
                textAlign: 'center',
                cursor: 'pointer',
                '&:hover': { backgroundColor: 'action.hover' }
              }}
              onClick={() => onRoleSelect('GovernmentOfficial')}
            >
              <AccountBalanceIcon sx={{ fontSize: 60, color: 'primary.main' }} />
              <Typography variant="h5" sx={{ mt: 2 }}>
                Government Official Portal
              </Typography>
              <Typography variant="body1" color="text.secondary" sx={{ mt: 1 }}>
                Manage inspectors and monitor transactions
              </Typography>
            </Paper>
          </Grid>
        )}

        {userRole.isLandInspector && (
          <Grid item xs={12} md={6}>
            <Paper 
              elevation={3}
              sx={{ 
                p: 3, 
                textAlign: 'center',
                cursor: 'pointer',
                '&:hover': { backgroundColor: 'action.hover' }
              }}
              onClick={() => onRoleSelect('LandInspector')}
            >
              <VerifiedUserIcon sx={{ fontSize: 60, color: 'primary.main' }} />
              <Typography variant="h5" sx={{ mt: 2 }}>
                Land Inspector Portal
              </Typography>
              <Typography variant="body1" color="text.secondary" sx={{ mt: 1 }}>
                Review and verify land registrations
              </Typography>
            </Paper>
          </Grid>
        )}

        {!userRole.isGovernmentOfficial && !userRole.isLandInspector && (
          <>
            {!userRole.isRegistered ? (
              <Grid item xs={12}>
                <Paper elevation={3} sx={{ p: 3, textAlign: 'center' }}>
                  <Typography variant="h5" gutterBottom>
                    Welcome to Land Registration System
                  </Typography>
                  <Typography variant="body1" sx={{ mb: 3 }}>
                    Please register with your details to buy or sell land
                  </Typography>
                  <Button
                    variant="contained"
                    color="primary"
                    size="large"
                    onClick={() => setShowRegistrationDialog(true)}
                  >
                    Register Now
                  </Button>
                </Paper>
              </Grid>
            ) : (
              <>
                <Grid item xs={12} md={6}>
                  <Paper 
                    elevation={3}
                    sx={{ 
                      p: 3, 
                      textAlign: 'center',
                      cursor: 'pointer',
                      '&:hover': { backgroundColor: 'action.hover' }
                    }}
                    onClick={() => onRoleSelect('Seller')}
                  >
                    <SellIcon sx={{ fontSize: 60, color: 'primary.main' }} />
                    <Typography variant="h5" sx={{ mt: 2 }}>
                      Seller Portal
                    </Typography>
                    <Typography variant="body1" color="text.secondary" sx={{ mt: 1 }}>
                      Register and sell your land
                    </Typography>
                  </Paper>
                </Grid>
                <Grid item xs={12} md={6}>
                  <Paper 
                    elevation={3}
                    sx={{ 
                      p: 3, 
                      textAlign: 'center',
                      cursor: 'pointer',
                      '&:hover': { backgroundColor: 'action.hover' }
                    }}
                    onClick={() => onRoleSelect('Buyer')}
                  >
                    <ShoppingCartIcon sx={{ fontSize: 60, color: 'primary.main' }} />
                    <Typography variant="h5" sx={{ mt: 2 }}>
                      Buyer Portal
                    </Typography>
                    <Typography variant="body1" color="text.secondary" sx={{ mt: 1 }}>
                      Browse and purchase land
                    </Typography>
                  </Paper>
                </Grid>
              </>
            )}
          </>
        )}
      </Grid>

      <Dialog 
        open={showRegistrationDialog} 
        onClose={() => {
          setShowRegistrationDialog(false);
          setError('');
          setRegistrationData({ name: '', aadharNumber: '', panNumber: '' });
        }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Register for Land Registration System</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12}>
              <TextField
                name="name"
                label="Full Name"
                fullWidth
                value={registrationData.name}
                onChange={handleInputChange}
                required
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                name="aadharNumber"
                label="Aadhar Number"
                fullWidth
                value={registrationData.aadharNumber}
                onChange={handleInputChange}
                required
                inputProps={{ maxLength: 12 }}
                helperText="12 digit Aadhar number"
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                name="panNumber"
                label="PAN Number"
                fullWidth
                value={registrationData.panNumber}
                onChange={handleInputChange}
                required
                inputProps={{ maxLength: 10 }}
                helperText="10 character PAN number"
              />
            </Grid>
            {error && (
              <Grid item xs={12}>
                <Typography color="error">{error}</Typography>
              </Grid>
            )}
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => {
            setShowRegistrationDialog(false);
            setError('');
            setRegistrationData({ name: '', aadharNumber: '', panNumber: '' });
          }}>
            Cancel
          </Button>
          <Button onClick={handleRegister} variant="contained" color="primary">
            Register
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default RoleSelector;
