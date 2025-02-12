const {Client} = require('pg');

const client = new Client({
    host: 'localhost',
    user: 'postgres',
    port: 6969,
    password: 'postgres',
    database: 'gis_db'
})

client.connect();

client.query('SELECT * FROM spatial_ref_sys', (err, res) => {
    if (err) {
        console.error(err);
        return;
    }
    console.log(res.rows);
    client.end();
})