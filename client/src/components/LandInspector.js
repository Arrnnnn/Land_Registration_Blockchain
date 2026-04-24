import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Grid,
  Link,
  Alert
} from '@mui/material';

function LandInspector({ contract, account }) {
  const [pendingLands, setPendingLands] = useState([]);
  const [selectedLand, setSelectedLand] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    loadPendingLands();
  }, [contract, account]);

  const loadPendingLands = async () => {
    try {
      const lands = await contract.getPendingLandsForInspector(account);
      const landDetails = await Promise.all(
        lands.map(async (landId) => {
          const land = await contract.lands(landId);
          return {
            id: landId.toString(),
            state: land.location.state,
            district: land.location.district,
            taluk: land.location.taluk,
            area: land.area.toString(),
            price: land.price.toString(),
            seller: land.seller,
            ownershipDoc: land.ownershipDoc,
            aadharCard: land.aadharCard,
            panCard: land.panCard,
            revenueDoc: land.revenueDoc
          };
        })
      );
      setPendingLands(landDetails);
    } catch (err) {
      console.error('Error loading pending lands:', err);
      setError('Failed to load pending lands');
    }
  };

  const handleVerify = async (landId, isApproved) => {
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const tx = await contract.verifyLand(landId, isApproved);
      await tx.wait();
      
      setSuccess(`Land ${isApproved ? 'approved' : 'rejected'} successfully`);
      setSelectedLand(null);
      loadPendingLands(); // Refresh the list
    } catch (err) {
      console.error('Verification error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleViewDocuments = (land) => {
    setSelectedLand(land);
  };

  const getIPFSLink = (hash) => {
    return `https://ipfs.io/ipfs/${hash}`;
  };

  return (
    <Box sx={{ mt: 3 }}>
      <Typography variant="h5" gutterBottom>
        Land Inspector Dashboard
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

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>ID</TableCell>
              <TableCell>Location</TableCell>
              <TableCell>Area (sq. ft.)</TableCell>
              <TableCell>Price (ETH)</TableCell>
              <TableCell>Seller</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {pendingLands.map((land) => (
              <TableRow key={land.id}>
                <TableCell>{land.id}</TableCell>
                <TableCell>
                  {land.state}, {land.district}, {land.taluk}
                </TableCell>
                <TableCell>{land.area}</TableCell>
                <TableCell>{land.price}</TableCell>
                <TableCell>{land.seller}</TableCell>
                <TableCell>
                  <Button
                    variant="outlined"
                    size="small"
                    onClick={() => handleViewDocuments(land)}
                    sx={{ mr: 1 }}
                  >
                    View Documents
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {pendingLands.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} align="center">
                  No pending lands for verification
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog
        open={!!selectedLand}
        onClose={() => setSelectedLand(null)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          Land Documents - ID: {selectedLand?.id}
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <Typography variant="subtitle1" gutterBottom>
                Ownership Document
              </Typography>
              <Link
                href={getIPFSLink(selectedLand?.ownershipDoc)}
                target="_blank"
                rel="noopener noreferrer"
              >
                View Document
              </Link>
            </Grid>
            <Grid item xs={12} md={6}>
              <Typography variant="subtitle1" gutterBottom>
                Aadhar Card
              </Typography>
              <Link
                href={getIPFSLink(selectedLand?.aadharCard)}
                target="_blank"
                rel="noopener noreferrer"
              >
                View Document
              </Link>
            </Grid>
            <Grid item xs={12} md={6}>
              <Typography variant="subtitle1" gutterBottom>
                PAN Card
              </Typography>
              <Link
                href={getIPFSLink(selectedLand?.panCard)}
                target="_blank"
                rel="noopener noreferrer"
              >
                View Document
              </Link>
            </Grid>
            <Grid item xs={12} md={6}>
              <Typography variant="subtitle1" gutterBottom>
                Revenue Document
              </Typography>
              <Link
                href={getIPFSLink(selectedLand?.revenueDoc)}
                target="_blank"
                rel="noopener noreferrer"
              >
                View Document
              </Link>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setSelectedLand(null)}
            color="inherit"
            disabled={loading}
          >
            Close
          </Button>
          <Button
            onClick={() => handleVerify(selectedLand.id, false)}
            color="error"
            variant="contained"
            disabled={loading}
            sx={{ mr: 1 }}
          >
            Reject
          </Button>
          <Button
            onClick={() => handleVerify(selectedLand.id, true)}
            color="primary"
            variant="contained"
            disabled={loading}
          >
            Approve
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default LandInspector;
