//! Applies the embedded migrations to the database named by `DATABASE_URL`.
//!
//! Usage: `cargo run -p lingua-infrastructure --bin migrate`

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let url =
        std::env::var("DATABASE_URL").map_err(|_| "DATABASE_URL must be set to run migrations")?;
    let database = lingua_infrastructure::Database::connect(&url, 4).await?;
    database.migrate().await?;
    println!("migrations applied");
    Ok(())
}
