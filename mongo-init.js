// mongo-init.js
try {
  console.log("============= Initializing replica set");
  rs.initiate({
    _id: "rs0",
    members: [{ _id: 0, host: "mongo:27017" }],
  });
} catch (e) {
  // If already initiated, it'll throw an error – ignore it
  print(e);
}
