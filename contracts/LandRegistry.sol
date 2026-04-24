// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

contract LandRegistry is ReentrancyGuard {
    address public constant GOVERNMENT_OFFICIAL = 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266;

    struct Location {
        string state;
        string district;
        string taluk;
    }

    struct Land {
        uint256 id;
        Location location;
        uint256 area;
        uint256 price;
        address owner;
        bool isVerified;
        bool isForSale;
        address assignedInspector;
        uint256 registrationDate;
        string ownershipDoc; // IPFS hash
        string aadharCard;   // IPFS hash
        string panCard;      // IPFS hash
        string revenueDoc;   // IPFS hash
        string ownerName;
        string aadharNumber;
        string panNumber;
    }

    struct LandInspector {
        address inspectorAddress;
        string name;
        bool isActive;
        string district; // Inspector is assigned to a specific district
    }

    struct LandTransfer {
        uint256 landId;
        address from;
        address to;
        uint256 timestamp;
        uint256 price;
        string transferDoc; // IPFS hash of transfer document
    }

    struct UserDetails {
        string name;
        string aadharNumber;
        string panNumber;
        bool isRegistered;
    }

    mapping(uint256 => Land) public lands;
    mapping(address => uint256[]) public ownerLands;
    mapping(uint256 => LandTransfer[]) public landHistory;
    mapping(address => LandInspector) public landInspectors;
    mapping(string => address[]) public districtInspectors; // District to inspectors mapping
    mapping(address => UserDetails) public users;
    
    uint256 public totalLands;
    uint256 public totalTransactions;

    event LandRegistered(uint256 indexed landId, address indexed owner, string state, string district);
    event LandVerified(uint256 indexed landId, address indexed inspector);
    event LandForSale(uint256 indexed landId, uint256 price);
    event LandTransferred(uint256 indexed landId, address indexed from, address indexed to, uint256 price);
    event InspectorAssigned(address indexed inspector, string district);
    event InspectorAdded(address indexed inspector, string name, string district);
    event UserRegistered(address indexed user, string name, string aadharNumber);
    event InspectorRemoved(address indexed inspector, string district);

    modifier onlyGovernmentOfficial() {
        require(msg.sender == GOVERNMENT_OFFICIAL, "Not authorized as government official");
        _;
    }

    modifier onlyLandInspector() {
        require(landInspectors[msg.sender].isActive, "Not authorized as land inspector");
        _;
    }

    modifier onlyRegisteredUser() {
        require(users[msg.sender].isRegistered, "User not registered");
        _;
    }

    function registerUser(
        string memory _name,
        string memory _aadharNumber,
        string memory _panNumber
    ) external {
        require(!users[msg.sender].isRegistered, "User already registered");
        users[msg.sender] = UserDetails({
            name: _name,
            aadharNumber: _aadharNumber,
            panNumber: _panNumber,
            isRegistered: true
        });
        emit UserRegistered(msg.sender, _name, _aadharNumber);
    }

    function addLandInspector(
        address _inspector,
        string memory _name,
        string memory _district
    ) external onlyGovernmentOfficial {
        require(!landInspectors[_inspector].isActive, "Inspector already exists");
        
        landInspectors[_inspector] = LandInspector({
            inspectorAddress: _inspector,
            name: _name,
            isActive: true,
            district: _district
        });
        
        districtInspectors[_district].push(_inspector);
        emit InspectorAdded(_inspector, _name, _district);
    }

    function registerLand(
        string memory _state,
        string memory _district,
        string memory _taluk,
        uint256 _area,
        uint256 _price,
        string memory _ownershipDoc,
        string memory _aadharCard,
        string memory _panCard,
        string memory _revenueDoc
    ) external onlyRegisteredUser {
        require(bytes(_state).length > 0, "State required");
        require(bytes(_district).length > 0, "District required");
        require(bytes(_taluk).length > 0, "Taluk required");
        
        // Check if there are inspectors for this district
        address[] memory inspectors = districtInspectors[_district];
        require(inspectors.length > 0, "No inspector available for this district");
        
        // Get the first available inspector
        address assignedInspector = inspectors[0];
        require(landInspectors[assignedInspector].isActive, "Inspector not active");
        
        totalLands++;
        lands[totalLands] = Land({
            id: totalLands,
            location: Location({
                state: _state,
                district: _district,
                taluk: _taluk
            }),
            area: _area,
            price: _price,
            owner: msg.sender,
            isVerified: false,
            isForSale: false,
            assignedInspector: assignedInspector,
            registrationDate: block.timestamp,
            ownershipDoc: _ownershipDoc,
            aadharCard: _aadharCard,
            panCard: _panCard,
            revenueDoc: _revenueDoc,
            ownerName: users[msg.sender].name,
            aadharNumber: users[msg.sender].aadharNumber,
            panNumber: users[msg.sender].panNumber
        });
        
        ownerLands[msg.sender].push(totalLands);
        emit LandRegistered(totalLands, msg.sender, _state, _district);
        emit InspectorAssigned(assignedInspector, _district);
    }

    function getDistrictInspectors(string memory _district) 
        external 
        view 
        returns (address[] memory) 
    {
        return districtInspectors[_district];
    }

    function assignInspectorToLand(uint256 _landId, address _inspector) 
        external 
        onlyGovernmentOfficial 
    {
        require(_landId <= totalLands, "Land does not exist");
        require(landInspectors[_inspector].isActive, "Not a valid inspector");
        require(
            keccak256(bytes(landInspectors[_inspector].district)) == 
            keccak256(bytes(lands[_landId].location.district)),
            "Inspector not authorized for this district"
        );
        
        lands[_landId].assignedInspector = _inspector;
        emit InspectorAssigned(_inspector, lands[_landId].location.district);
    }

    function verifyLand(uint256 _landId) external onlyLandInspector {
        require(_landId <= totalLands, "Land does not exist");
        require(!lands[_landId].isVerified, "Land already verified");
        require(lands[_landId].assignedInspector == msg.sender, "Not assigned to this land");
        require(
            keccak256(bytes(landInspectors[msg.sender].district)) == 
            keccak256(bytes(lands[_landId].location.district)),
            "Not authorized for this district"
        );
        
        lands[_landId].isVerified = true;
        emit LandVerified(_landId, msg.sender);
    }

    function putLandForSale(uint256 _landId, uint256 _price) external onlyRegisteredUser {
        require(_landId <= totalLands, "Land does not exist");
        require(lands[_landId].owner == msg.sender, "Not the owner");
        require(lands[_landId].isVerified, "Land not verified");
        
        lands[_landId].isForSale = true;
        lands[_landId].price = _price;
        emit LandForSale(_landId, _price);
    }

    function buyLand(
        uint256 _landId,
        string memory _transferDoc
    ) external payable onlyRegisteredUser nonReentrant {
        require(_landId <= totalLands, "Land does not exist");
        require(lands[_landId].isForSale, "Land not for sale");
        require(lands[_landId].owner != msg.sender, "Already owner");
        require(msg.value >= lands[_landId].price, "Insufficient payment");

        address payable previousOwner = payable(lands[_landId].owner);
        uint256 price = lands[_landId].price;

        lands[_landId].owner = msg.sender;
        lands[_landId].isForSale = false;

        // Update owner lands mappings
        uint256[] storage previousOwnerLands = ownerLands[previousOwner];
        for (uint256 i = 0; i < previousOwnerLands.length; i++) {
            if (previousOwnerLands[i] == _landId) {
                previousOwnerLands[i] = previousOwnerLands[previousOwnerLands.length - 1];
                previousOwnerLands.pop();
                break;
            }
        }
        ownerLands[msg.sender].push(_landId);

        landHistory[_landId].push(LandTransfer({
            landId: _landId,
            from: previousOwner,
            to: msg.sender,
            timestamp: block.timestamp,
            price: price,
            transferDoc: _transferDoc
        }));
        totalTransactions++;

        previousOwner.transfer(msg.value);
        emit LandTransferred(_landId, previousOwner, msg.sender, price);
    }

    function getInspectorLands(address _inspector) external view returns (uint256[] memory) {
        require(landInspectors[_inspector].isActive, "Not a valid inspector");
        uint256[] memory assignedLands = new uint256[](totalLands);
        uint256 count = 0;
        
        for (uint256 i = 1; i <= totalLands; i++) {
            if (lands[i].assignedInspector == _inspector && !lands[i].isVerified) {
                assignedLands[count] = i;
                count++;
            }
        }
        
        uint256[] memory result = new uint256[](count);
        for (uint256 i = 0; i < count; i++) {
            result[i] = assignedLands[i];
        }
        
        return result;
    }

    function getLandHistory(uint256 _landId) external view returns (LandTransfer[] memory) {
        require(_landId <= totalLands, "Land does not exist");
        return landHistory[_landId];
    }

    function isLandInspector(address _address) external view returns (bool) {
        return landInspectors[_address].isActive;
    }

    function getInspectorDistrict(address _inspector) external view returns (string memory) {
        require(landInspectors[_inspector].isActive, "Not a valid inspector");
        return landInspectors[_inspector].district;
    }

    function removeLandInspector(address _inspector) external onlyGovernmentOfficial {
        require(landInspectors[_inspector].isActive, "Inspector does not exist");
        string memory district = landInspectors[_inspector].district;
        
        // Remove from landInspectors mapping
        landInspectors[_inspector].isActive = false;
        
        // Remove from districtInspectors array
        address[] storage inspectors = districtInspectors[district];
        for (uint i = 0; i < inspectors.length; i++) {
            if (inspectors[i] == _inspector) {
                // Move the last element to this position and pop the last element
                inspectors[i] = inspectors[inspectors.length - 1];
                inspectors.pop();
                break;
            }
        }
        
        emit InspectorRemoved(_inspector, district);
    }
}
