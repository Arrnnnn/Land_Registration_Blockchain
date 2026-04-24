import React, { useState, useEffect } from 'react';
import { formatEther, parseEther } from 'ethers';
import {
  Card,
  CardContent,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Button,
  Alert,
  Box,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions
} from '@mui/material';

function LandList({ contract, account, isVerifier }) {
  const [lands, setLands] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sellDialog, setSellDialog] = useState(false);
  const [selectedLand, setSelectedLand] = useState(null);
  const [newPrice, setNewPrice] = useState('');

  useEffect(() => {
    loadLands();
  }, [contract, account]);

  const loadLands = async () => {
    if (!contract) return;
    
    setLoading(true);
    setError('');
    try {
      const landIds = await contract.getLandsByOwner(account);
      const landDetails = await Promise.all(
        landIds.map(async (id) => {
          const land = await contract.lands(id);
          return {
            id: land.id.toString(),
            location: land.location,
            area: formatEther(land.area),
            price: formatEther(land.price),
            isVerified: land.isVerified,
            isForSale: land.isForSale
          };
        })
      );
      setLands(landDetails);
    } catch (err) {
      setError('Error loading lands: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (landId) => {
    try {
      const tx = await contract.verifyLand(landId);
      await tx.wait();
      await loadLands();
    } catch (err) {
      setError('Error verifying land: ' + err.message);
    }
  };

  const handleSellClick = (land) => {
    setSelectedLand(land);
    setNewPrice(land.price);
    setSellDialog(true);
  };

  const handleSellConfirm = async () => {
    try {
      const tx = await contract.putLandForSale(
        selectedLand.id,
        parseEther(newPrice)
      );
      await tx.wait();
      setSellDialog(false);
      await loadLands();
    } catch (err) {
      setError('Error putting land for sale: ' + err.message);
    }
  };

  if (loading) {
    return (
      <Typography variant="h6" align="center">
        Loading...
      </Typography>
    );
  }

  return (
    <>
      <Card>
        <CardContent>
          <Typography variant="h5" gutterBottom>
            My Lands
          </Typography>

          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          {lands.length === 0 ? (
            <Typography variant="body1" align="center">
              You don't own any lands yet.
            </Typography>
          ) : (
            <TableContainer component={Paper}>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>ID</TableCell>
                    <TableCell>Location</TableCell>
                    <TableCell>Area (m²)</TableCell>
                    <TableCell>Price (ETH)</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {lands.map((land) => (
                    <TableRow key={land.id}>
                      <TableCell>{land.id}</TableCell>
                      <TableCell>{land.location}</TableCell>
                      <TableCell>{land.area}</TableCell>
                      <TableCell>{land.price}</TableCell>
                      <TableCell>
                        {land.isVerified ? 'Verified' : 'Unverified'}
                        {land.isForSale && ' - For Sale'}
                      </TableCell>
                      <TableCell>
                        {isVerifier && !land.isVerified && (
                          <Button
                            variant="contained"
                            color="primary"
                            onClick={() => handleVerify(land.id)}
                            sx={{ mr: 1 }}
                          >
                            Verify
                          </Button>
                        )}
                        {land.isVerified && !land.isForSale && (
                          <Button
                            variant="contained"
                            color="secondary"
                            onClick={() => handleSellClick(land)}
                          >
                            Put for Sale
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardContent>
      </Card>

      <Dialog open={sellDialog} onClose={() => setSellDialog(false)}>
        <DialogTitle>Put Land for Sale</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 2 }}>
            <TextField
              fullWidth
              label="Price (ETH)"
              type="number"
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              inputProps={{ min: "0", step: "0.01" }}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSellDialog(false)}>Cancel</Button>
          <Button onClick={handleSellConfirm} variant="contained" color="primary">
            Confirm
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

export default LandList;
