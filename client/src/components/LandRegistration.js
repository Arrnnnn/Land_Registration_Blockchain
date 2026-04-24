import React, { useState } from 'react';
import {
  Box,
  Button,
  TextField,
  Typography,
  Grid,
  Paper,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Alert
} from '@mui/material';
import { create } from 'ipfs-http-client';
import { Buffer } from 'buffer';
import { parseEther } from 'ethers';

// IPFS configuration
const projectId = ''; // Add your Infura IPFS project ID
const projectSecret = ''; // Add your Infura IPFS project secret
const auth = 'Basic ' + Buffer.from(projectId + ':' + projectSecret).toString('base64');

const client = create({
  host: 'ipfs.infura.io',
  port: 5001,
  protocol: 'https',
  headers: {
    authorization: auth,
  },
});

// Indian states and districts data (sample)
const states = [
  'Andhra Pradesh',
  'Karnataka',
  'Kerala',
  'Tamil Nadu',
  'Telangana'
  // Add more states
];

const districts = {
  'Andhra Pradesh': ['Anantapur', 'Chittoor', 'East Godavari', 'Guntur'],
  'Karnataka': ['Bangalore Urban', 'Mysore', 'Hubli-Dharwad', 'Mangalore'],
  'Kerala': ['Thiruvananthapuram', 'Kochi', 'Kozhikode', 'Thrissur'],
  'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai', 'Salem'],
  'Telangana': ['Hyderabad', 'Warangal', 'Nizamabad', 'Karimnagar']
  // Add more districts
};

const taluks = {
  'Bangalore Urban': ['Bangalore North', 'Bangalore South', 'Anekal'],
  'Chennai': ['Ambattur', 'Alandur', 'Madhavaram'],
  'Hyderabad': ['Ameerpet', 'Khairatabad', 'Secunderabad']
  // Add more taluks
};

function LandRegistration({ contract, account }) {
  const [formData, setFormData] = useState({
    state: '',
    district: '',
    taluk: '',
    area: '',
    price: '',
    ownershipDoc: null,
    aadharCard: null,
    panCard: null,
    revenueDoc: null
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));

    // Reset dependent fields
    if (name === 'state') {
      setFormData(prev => ({
        ...prev,
        district: '',
        taluk: ''
      }));
    } else if (name === 'district') {
      setFormData(prev => ({
        ...prev,
        taluk: ''
      }));
    }
  };

  const handleFileChange = (e) => {
    const { name, files } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: files[0]
    }));
  };

  const uploadToIPFS = async (file) => {
    try {
      const added = await client.add(file);
      return added.path;
    } catch (err) {
      console.error('IPFS upload error:', err);
      throw new Error('Failed to upload file to IPFS');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      // Validate form data
      if (!formData.state || !formData.district || !formData.taluk) {
        throw new Error('Please select all location fields');
      }

      if (!formData.area || !formData.price) {
        throw new Error('Please enter area and price');
      }

      if (!formData.ownershipDoc || !formData.aadharCard || !formData.panCard || !formData.revenueDoc) {
        throw new Error('Please upload all required documents');
      }

      // Upload documents to IPFS
      const ownershipDocHash = await uploadToIPFS(formData.ownershipDoc);
      const aadharCardHash = await uploadToIPFS(formData.aadharCard);
      const panCardHash = await uploadToIPFS(formData.panCard);
      const revenueDocHash = await uploadToIPFS(formData.revenueDoc);

      // Register land on blockchain
      const tx = await contract.registerLand(
        formData.state,
        formData.district,
        formData.taluk,
        parseEther(formData.area.toString()),
        parseEther(formData.price.toString()),
        ownershipDocHash,
        aadharCardHash,
        panCardHash,
        revenueDocHash
      );

      await tx.wait();
      setSuccess('Land registered successfully! Waiting for inspector verification.');
      
      // Reset form
      setFormData({
        state: '',
        district: '',
        taluk: '',
        area: '',
        price: '',
        ownershipDoc: null,
        aadharCard: null,
        panCard: null,
        revenueDoc: null
      });
    } catch (err) {
      console.error('Registration error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Paper elevation={3} sx={{ p: 3, mt: 3 }}>
      <Typography variant="h5" gutterBottom>
        Register Land for Sale
      </Typography>

      <form onSubmit={handleSubmit}>
        <Grid container spacing={3}>
          {/* Location Selection */}
          <Grid item xs={12} md={4}>
            <FormControl fullWidth required>
              <InputLabel>State</InputLabel>
              <Select
                name="state"
                value={formData.state}
                onChange={handleInputChange}
                label="State"
              >
                {states.map(state => (
                  <MenuItem key={state} value={state}>
                    {state}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={12} md={4}>
            <FormControl fullWidth required disabled={!formData.state}>
              <InputLabel>District</InputLabel>
              <Select
                name="district"
                value={formData.district}
                onChange={handleInputChange}
                label="District"
              >
                {formData.state && districts[formData.state]?.map(district => (
                  <MenuItem key={district} value={district}>
                    {district}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={12} md={4}>
            <FormControl fullWidth required disabled={!formData.district}>
              <InputLabel>Taluk</InputLabel>
              <Select
                name="taluk"
                value={formData.taluk}
                onChange={handleInputChange}
                label="Taluk"
              >
                {formData.district && taluks[formData.district]?.map(taluk => (
                  <MenuItem key={taluk} value={taluk}>
                    {taluk}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          {/* Land Details */}
          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              label="Area (sq. ft.)"
              name="area"
              type="number"
              value={formData.area}
              onChange={handleInputChange}
              required
            />
          </Grid>

          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              label="Price (ETH)"
              name="price"
              type="number"
              value={formData.price}
              onChange={handleInputChange}
              required
            />
          </Grid>

          {/* Document Upload */}
          <Grid item xs={12} md={6}>
            <Typography variant="subtitle2" gutterBottom>
              Ownership Document *
            </Typography>
            <input
              type="file"
              name="ownershipDoc"
              onChange={handleFileChange}
              required
              accept=".pdf,.jpg,.jpeg,.png"
            />
          </Grid>

          <Grid item xs={12} md={6}>
            <Typography variant="subtitle2" gutterBottom>
              Aadhar Card *
            </Typography>
            <input
              type="file"
              name="aadharCard"
              onChange={handleFileChange}
              required
              accept=".pdf,.jpg,.jpeg,.png"
            />
          </Grid>

          <Grid item xs={12} md={6}>
            <Typography variant="subtitle2" gutterBottom>
              PAN Card *
            </Typography>
            <input
              type="file"
              name="panCard"
              onChange={handleFileChange}
              required
              accept=".pdf,.jpg,.jpeg,.png"
            />
          </Grid>

          <Grid item xs={12} md={6}>
            <Typography variant="subtitle2" gutterBottom>
              Revenue Document *
            </Typography>
            <input
              type="file"
              name="revenueDoc"
              onChange={handleFileChange}
              required
              accept=".pdf,.jpg,.jpeg,.png"
            />
          </Grid>

          {/* Error and Success Messages */}
          {error && (
            <Grid item xs={12}>
              <Alert severity="error">{error}</Alert>
            </Grid>
          )}

          {success && (
            <Grid item xs={12}>
              <Alert severity="success">{success}</Alert>
            </Grid>
          )}

          {/* Submit Button */}
          <Grid item xs={12}>
            <Button
              type="submit"
              variant="contained"
              color="primary"
              size="large"
              disabled={loading}
            >
              {loading ? 'Registering...' : 'Register Land'}
            </Button>
          </Grid>
        </Grid>
      </form>
    </Paper>
  );
}

export default LandRegistration;
