import React, { useState, useEffect } from 'react';
import {
  Card,
  CardContent,
  Typography,
  Button,
  Grid,
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions
} from '@mui/material';
import { formatEther } from 'ethers';

function InspectorPortal({ contract, account }) {
  const [assignedLands, setAssignedLands] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [selectedLand, setSelectedLand] = useState(null);
  const [openDialog, setOpenDialog] = useState(false);

  useEffect(() => {
    loadAssignedLands();
  }, [contract, account]);

  const loadAssignedLands = async () => {
    if (!contract || !account) return;
    
    setLoading(true);
    try {
      const landIds = await contract.getAssignedLands(account);
      const landsData = await Promise.all(
        landIds.map(async (id) => {
          const land = await contract.lands(id);
          return {
            id: id.toString(),
            location: land.location,
            area: formatEther(land.area),
            price: formatEther(land.price),
            owner: land.owner,
            isVerified: land.isVerified,
            documents: land.documents
          };
        })
      );
      setAssignedLands(landsData.filter(land => !land.isVerified));
    } catch (err) {
      setError('Error loading assigned lands: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyLand = async () => {
    if (!selectedLand) return;
    
    try {
      const tx = await contract.verifyLand(selectedLand.id);
      await tx.wait();
      setSuccess('Land verified successfully!');
      loadAssignedLands();
      setOpenDialog(false);
    } catch (err) {
      setError('Error verifying land: ' + err.message);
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
    <Box sx={{ mt: 4 }}>
      <Typography variant="h4" gutterBottom>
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

      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Lands Pending Verification
          </Typography>

          {assignedLands.length === 0 ? (
            <Typography variant="body1" align="center" sx={{ mt: 2 }}>
              No lands are currently assigned for verification.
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
                    <TableCell>Documents</TableCell>
                    <TableCell>Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {assignedLands.map((land) => (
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
                          variant="outlined"
                          size="small"
                          onClick={() => window.open(`https://ipfs.io/ipfs/${land.documents}`, '_blank')}
                        >
                          View Documents
                        </Button>
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="contained"
                          color="primary"
                          onClick={() => {
                            setSelectedLand(land);
                            setOpenDialog(true);
                          }}
                        >
                          Verify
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

      <Dialog open={openDialog} onClose={() => setOpenDialog(false)}>
        <DialogTitle>Verify Land</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to verify this land? This action cannot be undone.
          </DialogContentText>
          {selectedLand && (
            <Box sx={{ mt: 2 }}>
              <Typography><strong>Location:</strong> {selectedLand.location}</Typography>
              <Typography><strong>Area:</strong> {selectedLand.area} m²</Typography>
              <Typography><strong>Price:</strong> {selectedLand.price} ETH</Typography>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
          <Button onClick={handleVerifyLand} variant="contained" color="primary">
            Verify Land
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default InspectorPortal;
