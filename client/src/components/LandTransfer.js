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
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions
} from '@mui/material';

function LandTransfer({ contract, account }) {
  const [availableLands, setAvailableLands] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedLand, setSelectedLand] = useState(null);
  const [buyDialog, setBuyDialog] = useState(false);

  useEffect(() => {
    loadAvailableLands();
  }, [contract]);

  const loadAvailableLands = async () => {
    if (!contract) return;
    
    setLoading(true);
    setError('');
    try {
      // This is a simplified version. In a real application,
      // you would need to implement a way to get all lands for sale
      const totalLands = await contract.totalLands();
      const lands = [];
      
      for (let i = 1; i <= totalLands; i++) {
        const land = await contract.lands(i);
        if (land.isForSale && land.owner !== account) {
          lands.push({
            id: i.toString(),
            location: land.location,
            area: formatEther(land.area),
            price: formatEther(land.price),
            owner: land.owner
          });
        }
      }
      
      setAvailableLands(lands);
    } catch (err) {
      setError('Error loading available lands: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleBuyClick = (land) => {
    setSelectedLand(land);
    setBuyDialog(true);
  };

  const handleBuyConfirm = async () => {
    try {
      const tx = await contract.buyLand(selectedLand.id, {
        value: parseEther(selectedLand.price)
      });
      await tx.wait();
      setBuyDialog(false);
      await loadAvailableLands();
    } catch (err) {
      setError('Error buying land: ' + err.message);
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
            Available Lands for Purchase
          </Typography>

          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          {availableLands.length === 0 ? (
            <Typography variant="body1" align="center">
              No lands are currently available for purchase.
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
                    <TableCell>Owner</TableCell>
                    <TableCell>Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {availableLands.map((land) => (
                    <TableRow key={land.id}>
                      <TableCell>{land.id}</TableCell>
                      <TableCell>{land.location}</TableCell>
                      <TableCell>{land.area}</TableCell>
                      <TableCell>{land.price}</TableCell>
                      <TableCell>
                        {`${land.owner.slice(0, 6)}...${land.owner.slice(-4)}`}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="contained"
                          color="primary"
                          onClick={() => handleBuyClick(land)}
                        >
                          Buy
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardContent>
      </Card>

      <Dialog open={buyDialog} onClose={() => setBuyDialog(false)}>
        <DialogTitle>Confirm Purchase</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to buy this land for {selectedLand?.price} ETH?
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBuyDialog(false)}>Cancel</Button>
          <Button onClick={handleBuyConfirm} variant="contained" color="primary">
            Confirm Purchase
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

export default LandTransfer;
