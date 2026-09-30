@description('Globally unique Cosmos DB account name.')
param accountName string
@description('Azure region. Keep colocated with the application unless measured latency or residency requirements say otherwise.')
param location string = resourceGroup().location
@description('Cosmos SQL database name.')
param databaseName string
@description('Single-container name used by the application data model.')
param containerName string
@minValue(400)
@maxValue(1000)
@description('Manual RU/s provisioned for the free-tier account. Raise only after verifying Azure billing implications.')
param throughput int = 1000
resource account 'Microsoft.DocumentDB/databaseAccounts@2024-11-15' = { name: accountName location: location kind: 'GlobalDocumentDB' properties: { databaseAccountOfferType: 'Standard' locations: [{ locationName: location failoverPriority: 0 isZoneRedundant: false }] consistencyPolicy: { defaultConsistencyLevel: 'Session' } enableFreeTier: true publicNetworkAccess: 'Enabled' } }
resource database 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases@2024-11-15' = { parent: account name: databaseName properties: { resource: { id: databaseName } options: { throughput: throughput } } }
resource container 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers@2024-11-15' = { parent: database name: containerName properties: { resource: { id: containerName partitionKey: { paths: ['/pk'] kind: 'Hash' } indexingPolicy: { automatic: true indexingMode: 'consistent' includedPaths: [{ path: '/*' }] excludedPaths: [{ path: '/rawProviderPayload/*' }] } } } }
output cosmosEndpoint string = account.properties.documentEndpoint
