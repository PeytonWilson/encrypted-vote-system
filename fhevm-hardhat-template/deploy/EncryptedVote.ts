import { DeployFunction } from "hardhat-deploy/types";
import { HardhatRuntimeEnvironment } from "hardhat/types";

const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployer } = await hre.getNamedAccounts();
  const { deploy } = hre.deployments;

  const deployedEncryptedVote = await deploy("EncryptedVote", {
    from: deployer,
    log: true,
  });

  console.log(`EncryptedVote contract: `, deployedEncryptedVote.address);
};
export default func;
func.id = "deploy_encryptedVote"; // id required to prevent reexecution
func.tags = ["EncryptedVote"];


