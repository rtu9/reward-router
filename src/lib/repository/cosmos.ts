import { CosmosClient } from "@azure/cosmos";
import type { RuntimeConfig } from "@/lib/config/runtime";
import type { StoreRecord, StoreRepository } from "@/lib/repository/types";

interface StoreDocument extends StoreRecord {
  pk: "STORE";
  type: "store";
}

export class CosmosStoreRepository implements StoreRepository {
  private readonly client: CosmosClient;
  private readonly databaseName: string;
  private readonly containerName: string;

  constructor(config: RuntimeConfig) {
    if (!config.cosmosEndpoint || !config.cosmosKey || !config.cosmosDatabaseName || !config.cosmosContainerName) {
      throw new Error("COSMOS_CONFIGURATION_INCOMPLETE");
    }
    this.databaseName = config.cosmosDatabaseName;
    this.containerName = config.cosmosContainerName;
    this.client = new CosmosClient({ endpoint: config.cosmosEndpoint, key: config.cosmosKey });
  }

  async listEnabledStores() {
    const query = {
      query: "SELECT * FROM c WHERE c.pk = @pk AND c.type = @type AND c.enabled = true",
      parameters: [
        { name: "@pk", value: "STORE" },
        { name: "@type", value: "store" },
      ],
    };
    const { resources } = await this.container().items.query<StoreDocument>(query, { partitionKey: "STORE" }).fetchAll();
    return resources.map(({ pk: _pk, type: _type, ...store }) => store).sort((a, b) => a.name.localeCompare(b.name));
  }

  async getStoreBySlug(slug: string) {
    const query = {
      query: "SELECT TOP 1 * FROM c WHERE c.pk = @pk AND c.type = @type AND c.slug = @slug AND c.enabled = true",
      parameters: [
        { name: "@pk", value: "STORE" },
        { name: "@type", value: "store" },
        { name: "@slug", value: slug },
      ],
    };
    const { resources } = await this.container().items.query<StoreDocument>(query, { partitionKey: "STORE" }).fetchAll();
    const document = resources[0];
    if (!document) return null;
    const { pk: _pk, type: _type, ...store } = document;
    return store;
  }

  async upsertStore(store: StoreRecord) {
    const document: StoreDocument = { ...store, pk: "STORE", type: "store" };
    const { resource } = await this.container().items.upsert(document);
    if (!resource) throw new Error("STORE_WRITE_FAILED");
    const { pk: _pk, type: _type, ...saved } = resource as StoreDocument;
    return saved;
  }

  private container() {
    return this.client.database(this.databaseName).container(this.containerName);
  }
}
