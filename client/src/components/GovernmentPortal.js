import React, { useState, useEffect } from 'react';
import {
  Card,
  CardContent,
  Typography,
  Button,
  TextField,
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
  DialogActions,
  MenuItem
} from '@mui/material';

function GovernmentPortal({ contract, account }) {
  const [users, setUsers] = useState([]);
  const [lands, setLands] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [openDialog, setOpenDialog] = useState(false);
  const [selectedLand, setSelectedLand] = useState(null);
  const [selectedInspector, setSelectedInspector] = useState('');
  const [newUserAddress, setNewUserAddress] = useState('');
  const [newUserRole, setNewUserRole] = useState('');

  const roles = ['LandInspector', 'Seller', 'Buyer'];

  useEffect(() => {
    loadData();
  }, [contract]);

  const loadData = async () => {
    if (!contract) return;
    setLoading(true);
    try {
      // Load total lands
      const totalLands = await contract.totalLands();
      const landsData = [];
      for (let i = 1; i <= totalLands; i++) {
        const land = await contract.lands(i);
        if (!land.isVerified) {
          landsData.push({
            id: i,
            location: land.location,
            area: land.area.toString(),
            owner: land.owner,
            assignedInspector: land.assignedInspector
          });
        }
      }
      setLands(landsData);
    } catch (err) {
      setError('Error loading data: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAssignInspector = async () => {
    if (!selectedLand || !selectedInspector) return;
    
    try {
      const tx = await contract.assignInspectorToLand(selectedLand.id, selectedInspector);
      await tx.wait();
      setSuccess('Inspector assigned successfully!');
      loadData();
      setOpenDialog(false);
    } catch (err) {
      setError('Error assigning inspector: ' + err.message);
    }
  };

  const handleAddUser = async () => {
    if (!newUserAddress || !newUserRole) return;
    
    try {
      const tx = await contract.assignRole(newUserAddress, newUserRole, true);
      await tx.wait();
      setSuccess(`${newUserRole} role assigned to ${newUserAddress}`);
      setNewUserAddress('');
      setNewUserRole('');
    } catch (err) {
      setError('Error adding user: ' + err.message);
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
        Government Official Portal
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

      <Grid container spacing={3}>
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Add New User
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} md={5}>
                  <TextField
                    fullWidth
                    label="User Address"
                    value={newUserAddress}
                    onChange={(e) => setNewUserAddress(e.target.value)}
                  />
                </Grid>
                <Grid item xs={12} md={5}>
                  <TextField
                    fullWidth
                    select
                    label="Role"
                    value={newUserRole}
                    onChange={(e) => setNewUserRole(e.target.value)}
                  >
                    {roles.map((role) => (
                      <MenuItem key={role} value={role}>
                        {role}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>
                <Grid item xs={12} md={2}>
                  <Button
                    fullWidth
                    variant="contained"
                    onClick={handleAddUser}
                    sx={{ height: '56px' }}
                  >
                    Add User
                  </Button>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Unverified Lands
              </Typography>
              <TableContainer component={Paper}>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>ID</TableCell>
                      <TableCell>Location</TableCell>
                      <TableCell>Area</TableCell>
                      <TableCell>Owner</TableCell>
                      <TableCell>Inspector</TableCell>
                      <TableCell>Action</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {lands.map((land) => (
                      <TableRow key={land.id}>
                        <TableCell>{land.id}</TableCell>
                        <TableCell>{land.location}</TableCell>
                        <TableCell>{land.area}</TableCell>
                        <TableCell>
                          {`${land.owner.slice(0, 6)}...${land.owner.slice(-4)}`}
                        </TableCell>
                        <TableCell>
                          {land.assignedInspector === '0x0000000000000000000000000000000000000000'
                            ? 'Not Assigned'
                            : `${land.assignedInspector.slice(0, 6)}...${land.assignedInspector.slice(-4)}`}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="contained"
                            color="primary"
                            onClick={() => {
                              setSelectedLand(land);
                              setOpenDialog(true);
                            }}
                            disabled={land.assignedInspector !== '0x0000000000000000000000000000000000000000'}
                          >
                            Assign Inspector
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Dialog open={openDialog} onClose={() => setOpenDialog(false)}>
        <DialogTitle>Assign Inspector to Land</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            label="Inspector Address"
            value={selectedInspector}
            onChange={(e) => setSelectedInspector(e.target.value)}
            sx={{ mt: 2 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
          <Button onClick={handleAssignInspector} variant="contained" color="primary">
            Assign
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default GovernmentPortal;
